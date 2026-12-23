package com.transportation.transport.trip.domain;

import com.transportation.transport.common.api.PageResponse;
import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.error.ErrorCodes;
import com.transportation.transport.inventory.infra.BookingInventoryClient;
import com.transportation.transport.inventory.infra.BookingInventoryClient.Availability;
import com.transportation.transport.inventory.infra.BookingUnavailableException;
import com.transportation.transport.trip.TripErrorCodes;
import com.transportation.transport.trip.api.TripDetailResponse;
import com.transportation.transport.trip.api.TripDetailResponse.SeatClassFare;
import com.transportation.transport.trip.api.TripDetailResponse.StopPoint;
import com.transportation.transport.trip.api.TripSearchItem;
import com.transportation.transport.trip.api.TripSearchItem.StopRef;
import com.transportation.transport.trip.api.TripSearchResponse;
import com.transportation.transport.trip.api.TripSearchResponse.Facets;
import com.transportation.transport.trip.api.TripSearchResponse.ProviderFacet;
import com.transportation.transport.trip.infra.TripSearchRepository;
import com.transportation.transport.trip.infra.TripSearchRepository.RouteStopRow;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.LongSummaryStatistics;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Trip search combines the catalog (this service) with seat availability (booking-service, one batch
 * call). When booking-service is unavailable the trips are still listed with unknown availability
 * (ADR-002 §5.2); the frontend then does not allow booking.
 */
@Service
public class TripSearchService {

    private static final Logger log = LoggerFactory.getLogger(TripSearchService.class);

    private final TripSearchRepository repository;
    private final BookingInventoryClient booking;
    private final Clock clock;
    private final ZoneId zone;

    public TripSearchService(TripSearchRepository repository, BookingInventoryClient booking, Clock clock,
            @Value("${transport.search.zone:Asia/Ho_Chi_Minh}") ZoneId zone) {
        this.repository = repository;
        this.booking = booking;
        this.clock = clock;
        this.zone = zone;
    }

    public TripSearchResponse search(UUID origin, UUID destination, LocalDate date, int passengers,
            TripFilter filter, TripSort sort, int page, int size) {
        requireValid(filter);
        if (origin.equals(destination)) {
            throw invalid("Origin and destination must be different.");
        }
        Instant now = clock.instant();
        if (date.isBefore(LocalDate.ofInstant(now, zone))) {
            throw invalid("The travel date cannot be in the past.");
        }
        Instant from = date.atStartOfDay(zone).toInstant();
        Instant to = date.plusDays(1).atStartOfDay(zone).toInstant();
        List<TripSearchItem> candidates = repository.candidates(origin, destination, from, to, now);

        List<TripSearchItem> results;
        try {
            Map<UUID, Availability> availability =
                    booking.availability(candidates.stream().map(TripSearchItem::tripId).toList());
            results = candidates.stream()
                    .map(t -> t.withAvailability(seatsOf(availability, t.tripId()), true))
                    .filter(t -> t.availableSeats() >= passengers)
                    .toList();
        } catch (BookingUnavailableException e) {
            log.warn("Seat availability unknown, listing {} trips without it: {}", candidates.size(), e.getMessage());
            results = candidates;
        }
        List<TripSearchItem> matching = results.stream().filter(t -> filter.matches(t, zone))
                .sorted(sort.comparator()).toList();
        return TripSearchResponse.of(PageResponse.of(matching, page, size), facets(results));
    }

    private static Facets facets(List<TripSearchItem> trips) {
        List<ProviderFacet> providers = trips.stream()
                .collect(Collectors.groupingBy(TripSearchItem::providerId)).values().stream()
                .map(own -> new ProviderFacet(own.getFirst().providerId(), own.getFirst().providerName(), own.size()))
                .sorted(Comparator.comparing(ProviderFacet::name).thenComparing(ProviderFacet::providerId))
                .toList();
        LongSummaryStatistics prices = trips.stream().flatMap(t -> t.seatClasses().stream())
                .mapToLong(SeatClassFare::price).summaryStatistics();
        boolean none = prices.getCount() == 0;
        return new Facets(trips.size(), providers, none ? null : prices.getMin(), none ? null : prices.getMax());
    }

    private static void requireValid(TripFilter filter) {
        if (filter.priceMin() != null && filter.priceMax() != null && filter.priceMin() > filter.priceMax()) {
            throw invalid("The minimum price cannot exceed the maximum price.");
        }
        if (filter.departureFrom() != null && filter.departureTo() != null
                && !filter.departureFrom().isBefore(filter.departureTo())) {
            throw invalid("The departure window must end after it starts.");
        }
    }

    public TripDetailResponse detail(UUID tripId, UUID origin, UUID destination) {
        var header = repository.header(tripId)
                .filter(h -> h.status().equals("ON_SALE") || h.status().equals("SALE_CLOSED"))
                .orElseThrow(TripSearchService::notFound);
        List<RouteStopRow> stops = repository.routeStops(header.routeId());
        RouteStopRow o = stops.stream().filter(s -> s.stopId().equals(origin) && s.pickup()).findFirst()
                .orElseThrow(TripSearchService::notFound);
        RouteStopRow d = stops.stream().filter(s -> s.stopId().equals(destination) && s.dropoff()).findFirst()
                .orElseThrow(TripSearchService::notFound);
        if (d.stopSeq() <= o.stopSeq()) {
            throw notFound();
        }
        Instant start = header.departureTime();
        List<StopPoint> pickups = stops.stream().filter(s -> s.pickup() && s.stopSeq() < d.stopSeq())
                .map(s -> point(s, start)).toList();
        List<StopPoint> dropoffs = stops.stream().filter(s -> s.dropoff() && s.stopSeq() > o.stopSeq())
                .map(s -> point(s, start)).toList();

        Integer seats = null;
        boolean known = false;
        try {
            seats = seatsOf(booking.availability(List.of(tripId)), tripId);
            known = true;
        } catch (BookingUnavailableException e) {
            log.warn("Seat availability unknown for trip {}: {}", tripId, e.getMessage());
        }
        return new TripDetailResponse(tripId, header.providerName(), header.vehicleTypeName(), header.routeName(),
                new StopRef(o.stopId(), o.name()), new StopRef(d.stopId(), d.name()),
                start.plusSeconds(60L * o.offsetMin()), start.plusSeconds(60L * d.offsetMin()),
                d.offsetMin() - o.offsetMin(), repository.fares(tripId), pickups, dropoffs, seats, known);
    }

    private static int seatsOf(Map<UUID, Availability> availability, UUID tripId) {
        Availability a = availability.get(tripId);
        return a == null ? 0 : a.availableSeats();
    }

    private static StopPoint point(RouteStopRow stop, Instant tripDeparture) {
        return new StopPoint(stop.stopId(), stop.name(), tripDeparture.plusSeconds(60L * stop.offsetMin()));
    }

    private static ApiException invalid(String detail) {
        return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCodes.VALIDATION_ERROR, detail);
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, TripErrorCodes.TRIP_NOT_FOUND, "Trip not found.");
    }
}

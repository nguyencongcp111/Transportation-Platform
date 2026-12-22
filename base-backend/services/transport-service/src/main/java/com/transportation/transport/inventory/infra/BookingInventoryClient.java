package com.transportation.transport.inventory.infra;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.web.RequestIdFilter;
import com.transportation.transport.trip.TripErrorCodes;
import com.transportation.transport.trip.domain.SaleState;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Calls booking-service internal APIs directly (never through the gateway) with the shared
 * X-Internal-Token and the current X-Request-Id.
 */
@Component
public class BookingInventoryClient {

    private static final Logger log = LoggerFactory.getLogger(BookingInventoryClient.class);

    static final int MAX_BATCH = 200;

    public record InitResult(String status, int seatCount, boolean created) {
    }

    public record Availability(String inventoryStatus, int availableSeats) {
    }

    record AvailabilityResponse(List<Item> items) {
        record Item(UUID tripId, String inventoryStatus, int availableSeats) {
        }
    }

    private final RestClient search;
    private final RestClient commands;

    public BookingInventoryClient(@Value("${transport.booking.base-url}") String baseUrl,
            @Value("${transport.booking.internal-token:}") String token,
            @Value("${transport.booking.search-timeout:2s}") Duration searchTimeout,
            @Value("${transport.booking.command-timeout:10s}") Duration commandTimeout) {
        if (token == null || token.isBlank()) {
            throw new IllegalStateException("TRANSPORT_INTERNAL_TOKEN must be set to call booking-service");
        }
        this.search = client(baseUrl, token, searchTimeout);
        this.commands = client(baseUrl, token, commandTimeout);
    }

    private static RestClient client(String baseUrl, String token, Duration readTimeout) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build());
        factory.setReadTimeout(readTimeout);
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .defaultHeader("X-Internal-Token", token)
                .requestInitializer(request -> {
                    String requestId = MDC.get(RequestIdFilter.MDC_KEY);
                    if (requestId != null) {
                        request.getHeaders().set(RequestIdFilter.HEADER, requestId);
                    }
                })
                .build();
    }

    public InitResult initInventory(UUID tripId, InitInventoryPayload payload) {
        try {
            return commands.put().uri("/internal/trips/{tripId}/inventory", tripId).body(payload)
                    .retrieve().body(InitResult.class);
        } catch (HttpClientErrorException.Conflict e) {
            throw new ApiException(HttpStatus.CONFLICT, TripErrorCodes.TRIP_INVENTORY_CANCELLED,
                    "The trip inventory was cancelled and cannot be opened again.");
        } catch (ResourceAccessException | HttpServerErrorException e) {
            throw new BookingUnavailableException("booking-service unavailable while initializing inventory", e);
        }
    }

    /** Closes or reopens the sale of a trip; booking-service treats a repeated request as success. */
    public void changeSaleState(UUID tripId, UUID providerId, SaleState target) {
        try {
            commands.patch().uri("/internal/trips/{tripId}/inventory/sale-state", tripId)
                    .body(Map.of("providerId", providerId, "status", target)).retrieve().toBodilessEntity();
        } catch (HttpClientErrorException.Conflict e) {
            throw new ApiException(HttpStatus.CONFLICT, TripErrorCodes.TRIP_INVENTORY_CANCELLED,
                    "The trip inventory was cancelled; its sale state cannot change.");
        } catch (ResourceAccessException | HttpServerErrorException e) {
            throw new BookingUnavailableException("booking-service unavailable while changing the sale state", e);
        }
    }

    /** Seat availability for many trips, split into batches of at most 200 ids. */
    public Map<UUID, Availability> availability(Collection<UUID> tripIds) {
        Map<UUID, Availability> result = new HashMap<>();
        List<UUID> ids = new ArrayList<>(tripIds);
        for (int from = 0; from < ids.size(); from += MAX_BATCH) {
            List<UUID> chunk = ids.subList(from, Math.min(ids.size(), from + MAX_BATCH));
            try {
                AvailabilityResponse response = search.post().uri("/internal/inventory/availability/batch")
                        .body(Map.of("tripIds", chunk)).retrieve().body(AvailabilityResponse.class);
                if (response != null && response.items() != null) {
                    response.items().forEach(i -> result.put(i.tripId(),
                            new Availability(i.inventoryStatus(), i.availableSeats())));
                }
            } catch (HttpClientErrorException e) {
                // Our request was rejected (wrong internal token, contract mismatch): a misconfiguration worth an
                // ERROR, but the public search still lists trips without seat counts.
                log.error("booking-service rejected the availability request with {}", e.getStatusCode());
                throw new BookingUnavailableException("booking-service rejected the availability request", e);
            } catch (RestClientException e) {
                // Connection refused, timeout, 5xx or an unreadable body: availability is unknown.
                throw new BookingUnavailableException("booking-service unavailable while reading availability", e);
            }
        }
        return result;
    }
}

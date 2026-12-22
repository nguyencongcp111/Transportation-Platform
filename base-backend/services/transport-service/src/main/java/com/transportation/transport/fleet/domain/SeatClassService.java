package com.transportation.transport.fleet.domain;

import com.transportation.transport.fleet.FleetErrorCodes;
import com.transportation.transport.fleet.api.SeatClassRequest;
import com.transportation.transport.fleet.api.SeatClassResponse;
import com.transportation.transport.fleet.infra.SeatClassQueries;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Plan C9. Name and amenities can change at any time; trips on sale keep their snapshot in booking-service. */
@Service
public class SeatClassService {

    private final SeatClassQueries seatClasses;
    private final Clock clock;

    public SeatClassService(SeatClassQueries seatClasses, Clock clock) {
        this.seatClasses = seatClasses;
        this.clock = clock;
    }

    public List<SeatClassResponse> list(UUID providerId) {
        return seatClasses.list(providerId);
    }

    @Transactional
    public SeatClassResponse create(UUID providerId, SeatClassRequest request) {
        UUID id = UUID.randomUUID();
        try {
            seatClasses.insert(providerId, id, request.name().trim(), amenities(request), clock.instant());
        } catch (DuplicateKeyException taken) {
            throw nameTaken();
        }
        return seatClasses.find(providerId, id).orElseThrow();
    }

    @Transactional
    public SeatClassResponse update(UUID providerId, UUID id, SeatClassRequest request) {
        int changed;
        try {
            changed = seatClasses.update(providerId, id, request.name().trim(), amenities(request), clock.instant());
        } catch (DuplicateKeyException taken) {
            throw nameTaken();
        }
        if (changed == 0) {
            throw FleetErrors.notFound(FleetErrorCodes.SEAT_CLASS_NOT_FOUND, "Seat class not found.");
        }
        return seatClasses.find(providerId, id).orElseThrow();
    }

    private static List<String> amenities(SeatClassRequest request) {
        return request.amenities() == null ? List.of()
                : request.amenities().stream().map(String::trim).map(a -> a.replace(",", " ")).distinct().toList();
    }

    private static RuntimeException nameTaken() {
        return FleetErrors.conflict(FleetErrorCodes.SEAT_CLASS_NAME_TAKEN, "A seat class with this name exists.");
    }
}

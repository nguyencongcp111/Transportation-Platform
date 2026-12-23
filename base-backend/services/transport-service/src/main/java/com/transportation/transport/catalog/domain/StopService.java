package com.transportation.transport.catalog.domain;

import com.transportation.transport.catalog.api.CreateStopRequest;
import com.transportation.transport.catalog.api.StopSuggestion;
import com.transportation.transport.catalog.infra.StopQueries;
import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.text.TextNormalizer;
import java.time.Clock;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Shared stops: providers add the ones that do not exist yet (plan C3). */
@Service
public class StopService {

    public static final String STOP_ALREADY_EXISTS = "STOP_ALREADY_EXISTS";

    private final StopQueries stops;
    private final Clock clock;

    public StopService(StopQueries stops, Clock clock) {
        this.stops = stops;
        this.clock = clock;
    }

    public StopSuggestion create(CreateStopRequest request) {
        String name = request.name().trim();
        String ward = request.ward().trim();
        String province = request.province().trim();
        String address = request.address() == null || request.address().isBlank() ? null : request.address().trim();
        String normalized = TextNormalizer.normalize(name);
        // "Hà Nam", "ha nam" and "HÀ NAM" are one province: compare normalized, like stop names.
        stops.findSame(normalized, ward, province).ifPresent(existing -> {
            throw alreadyExists(existing);
        });
        UUID id = UUID.randomUUID();
        try {
            stops.insert(id, name, normalized, ward, province, address, clock.instant());
        } catch (DuplicateKeyException exists) {
            throw alreadyExists(stops.idByPlace(normalized, ward, province));
        }
        return new StopSuggestion(id, name, ward, province);
    }

    private static ApiException alreadyExists(UUID existing) {
        return new ApiException(HttpStatus.CONFLICT, STOP_ALREADY_EXISTS, "This stop already exists.")
                .withProperty("stopId", existing);
    }
}

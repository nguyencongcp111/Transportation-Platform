package com.transportation.transport.catalog.api;

import com.transportation.transport.catalog.infra.StopQueries;
import com.transportation.transport.common.text.TextNormalizer;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Suggestions while typing origin/destination, accent-insensitive (UCBus01). Public. */
@RestController
public class StopSuggestionController {

    private final StopQueries stops;

    public StopSuggestionController(StopQueries stops) {
        this.stops = stops;
    }

    @GetMapping("/api/stops/suggestions")
    List<StopSuggestion> suggestions(@RequestParam(defaultValue = "") String query,
            @RequestParam(required = false) UUID originStopId) {
        String normalized = TextNormalizer.normalize(query);
        if (originStopId != null) {
            return stops.destinationsFrom(originStopId, normalized);
        }
        return normalized.isEmpty() ? List.of() : stops.byName(normalized);
    }
}

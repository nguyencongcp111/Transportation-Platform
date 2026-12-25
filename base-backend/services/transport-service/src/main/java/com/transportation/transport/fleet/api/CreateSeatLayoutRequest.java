package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.SeatLayoutTemplate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;

/** Plan C10: every seat gets {@code defaultSeatClassId}, except decks listed in {@code deckSeatClassIds}. */
public record CreateSeatLayoutRequest(@NotBlank @Size(max = 100) String name, @NotNull SeatLayoutTemplate templateCode,
        @NotNull UUID defaultSeatClassId, Map<Integer, @NotNull UUID> deckSeatClassIds) {
}

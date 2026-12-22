package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.SeatLayoutTemplate;

public record SeatLayoutTemplateResponse(SeatLayoutTemplate code, String name, int decks, int rows, int cols,
        int seatCount) {

    static SeatLayoutTemplateResponse from(SeatLayoutTemplate t) {
        return new SeatLayoutTemplateResponse(t, t.displayName(), t.decks(), t.rows(), t.cols(), t.seatCount());
    }
}

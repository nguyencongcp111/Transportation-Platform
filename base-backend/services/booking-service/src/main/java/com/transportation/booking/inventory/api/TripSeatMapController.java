package com.transportation.booking.inventory.api;

import com.transportation.booking.inventory.domain.SeatMapService;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Public seat map of a trip; routed by the gateway before transport's /api/trips/**. */
@RestController
public class TripSeatMapController {

    private final SeatMapService seatMapService;

    public TripSeatMapController(SeatMapService seatMapService) {
        this.seatMapService = seatMapService;
    }

    /** Seat status changes from second to second, so nothing may cache the answer. */
    @GetMapping("/api/trips/{tripId}/seats")
    ResponseEntity<SeatMapResponse> seatMap(@PathVariable UUID tripId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(seatMapService.seatMap(tripId));
    }
}

package com.transportation.booking.hold.api;

import com.transportation.booking.hold.domain.HoldService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Temporary seat holds of the signed-in customer (design §8.4); SecurityConfig asks for the customer role. */
@RestController
@RequestMapping("/api/holds")
public class HoldController {

    private final HoldService holds;

    public HoldController(HoldService holds) {
        this.holds = holds;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    HoldResponse hold(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody HoldRequest request) {
        return holds.hold(customer(jwt), request.tripId(), request.tripSeatIds());
    }

    /** 204 when the customer holds nothing on this trip. */
    @GetMapping("/current")
    ResponseEntity<HoldResponse> current(@AuthenticationPrincipal Jwt jwt, @RequestParam UUID tripId) {
        return holds.current(customer(jwt), tripId)
                .map(hold -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(hold))
                .orElseGet(() -> ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build());
    }

    @DeleteMapping("/{holdId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void release(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID holdId) {
        holds.release(customer(jwt), holdId);
    }

    /** The hold with the seats that are left, or 204 when none is. */
    @DeleteMapping("/{holdId}/seats")
    ResponseEntity<HoldResponse> releaseSeats(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID holdId,
            @RequestParam("tripSeatId") List<UUID> tripSeatIds) {
        return holds.releaseSeats(customer(jwt), holdId, tripSeatIds).map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    private static UUID customer(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}

package com.transportation.booking.common.web;

import com.transportation.booking.common.error.ApiException;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Test-only endpoints under the customer-only path. Never part of production code. */
@RestController
class HoldProbeController {

    @GetMapping("/api/holds/probe")
    String subject(@AuthenticationPrincipal Jwt jwt) {
        return jwt.getSubject();
    }

    @GetMapping("/api/holds/probe/properties")
    void properties() {
        throw new ApiException(HttpStatus.CONFLICT, "X", "d", Map.of("unavailableSeats", List.of("a")));
    }
}

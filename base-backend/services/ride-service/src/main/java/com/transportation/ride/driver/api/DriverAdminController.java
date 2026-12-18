package com.transportation.ride.driver.api;

import com.transportation.ride.common.api.PageResponse;
import com.transportation.ride.driver.domain.DriverReviewService;
import com.transportation.ride.driver.domain.DriverStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Administrator review of driver profiles (ADR-003 §5.3). */
@RestController
@RequestMapping("/api/drivers")
@PreAuthorize("hasRole('ADMIN')")
public class DriverAdminController {

    private final DriverReviewService reviews;

    public DriverAdminController(DriverReviewService reviews) {
        this.reviews = reviews;
    }

    @GetMapping
    PageResponse<AdminDriverSummary> list(@RequestParam(required = false) DriverStatus status,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return PageResponse.from(reviews.list(status, page, size), AdminDriverSummary::from);
    }

    @GetMapping("/{driverId}")
    DriverProfileResponse get(@PathVariable UUID driverId) {
        return DriverProfileResponse.from(reviews.get(driverId));
    }

    @PostMapping("/{driverId}/approve")
    DriverProfileResponse approve(@PathVariable UUID driverId, @Valid @RequestBody ApproveDriverRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return DriverProfileResponse.from(reviews.approve(driverId, request.expectedVersion(),
                UUID.fromString(jwt.getSubject())));
    }

    @PostMapping("/{driverId}/reject")
    DriverProfileResponse reject(@PathVariable UUID driverId, @Valid @RequestBody RejectDriverRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return DriverProfileResponse.from(reviews.reject(driverId, request.expectedVersion(),
                UUID.fromString(jwt.getSubject()), request.reason()));
    }
}

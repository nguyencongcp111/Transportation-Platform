package com.transportation.ride.driver.api;

import com.transportation.ride.driver.domain.AvailabilityService;
import com.transportation.ride.driver.domain.DriverProfileService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in driver's own profile. The driver always comes from the token subject, never from the client. */
@RestController
@RequestMapping("/api/drivers/me")
@PreAuthorize("hasRole('DRIVER')")
public class DriverMeController {

    private final DriverProfileService profiles;
    private final AvailabilityService availability;

    public DriverMeController(DriverProfileService profiles, AvailabilityService availability) {
        this.profiles = profiles;
        this.availability = availability;
    }

    @GetMapping
    DriverProfileResponse mine(@AuthenticationPrincipal Jwt jwt) {
        return DriverProfileResponse.from(profiles.mine(userId(jwt)));
    }

    @PutMapping
    ResponseEntity<DriverProfileResponse> submit(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody SubmitDriverProfileRequest request) {
        DriverProfileService.Submission submission = profiles.submit(userId(jwt), request);
        return ResponseEntity.status(submission.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(DriverProfileResponse.from(submission.profile()));
    }

    @PutMapping("/availability")
    DriverProfileResponse setAvailability(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody AvailabilityRequest request) {
        return DriverProfileResponse.from(availability.set(userId(jwt), request.available()));
    }

    static UUID userId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}

package com.transportation.transport.common.error;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Test-only endpoints that trigger each error path. Never part of production code. */
@RestController
@RequestMapping("/test/errors")
class ErrorProbeController {

    record ProbeRequest(@NotBlank @Email String email, @NotBlank String name) {
    }

    @PostMapping("/validation")
    ProbeRequest validation(@Valid @RequestBody ProbeRequest request) {
        return request;
    }

    @GetMapping("/conflict")
    void conflict() {
        throw new ApiException(HttpStatus.CONFLICT, "SEAT_ALREADY_HELD", "Seat is already held.");
    }

    @GetMapping("/boom")
    void boom() {
        throw new IllegalStateException("SELECT * FROM users WHERE password = 'x'");
    }
}

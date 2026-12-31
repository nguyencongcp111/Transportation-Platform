package com.transportation.booking.payment.api;

import com.transportation.booking.payment.domain.PaymentService;
import com.transportation.booking.payment.domain.PaymentService.Started;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PaymentController {

    private final PaymentService payments;

    public PaymentController(PaymentService payments) {
        this.payments = payments;
    }

    /** 201 for a new payment, 200 for the one already waiting. */
    @PostMapping("/api/bookings/{bookingId}/payments")
    ResponseEntity<PaymentResponse> start(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID bookingId,
            @Valid @RequestBody StartPaymentRequest request) {
        Started started = payments.start(UUID.fromString(jwt.getSubject()), bookingId, request.method());
        return ResponseEntity.status(started.isNew() ? HttpStatus.CREATED : HttpStatus.OK).body(started.payment());
    }
}

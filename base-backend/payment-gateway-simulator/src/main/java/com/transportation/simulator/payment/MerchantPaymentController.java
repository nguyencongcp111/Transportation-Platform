package com.transportation.simulator.payment;

import com.transportation.simulator.payment.SimulatedPayments.Created;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** What merchant services call directly; the gateway does not route it. */
@RestController
class MerchantPaymentController {

    record CreatePaymentRequest(@NotNull UUID paymentId, @Positive long amount, @NotBlank String description,
            @NotNull Instant deadline, @NotBlank String callbackUrl) {
    }

    record CreatePaymentResponse(String gatewayTransactionRef, String qrPayload, Instant deadline) {
    }

    private final SimulatedPayments payments;
    private final SimulatorProperties properties;

    MerchantPaymentController(SimulatedPayments payments, SimulatorProperties properties) {
        this.payments = payments;
        this.properties = properties;
    }

    /** 201 for a new payment, 200 when this paymentId is already known. */
    @PostMapping("/simulator/payments")
    ResponseEntity<CreatePaymentResponse> create(@Valid @RequestBody CreatePaymentRequest request) {
        Created created = payments.create(request.paymentId(), request.amount(), request.description(),
                request.deadline(), request.callbackUrl());
        SimulatedPayment payment = created.payment();
        return ResponseEntity.status(created.isNew() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(new CreatePaymentResponse(payment.ref(), properties.bankPageUrl() + "/" + payment.ref(),
                        payment.deadline()));
    }
}

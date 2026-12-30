package com.transportation.simulator.payment;

import com.transportation.simulator.payment.SimulatedRefunds.Created;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** What merchant services call directly to give money back; the gateway does not route it. */
@RestController
class MerchantRefundController {

    record RefundRequest(@NotBlank String gatewayTransactionRef, @Positive long amount) {
    }

    record RefundResponse(String gatewayRefundRef, long amount, Instant refundedAt) {
    }

    private final SimulatedRefunds refunds;

    MerchantRefundController(SimulatedRefunds refunds) {
        this.refunds = refunds;
    }

    /** 201 for a new refund, 200 when this Idempotency-Key already made it. */
    @PostMapping("/simulator/refunds")
    ResponseEntity<RefundResponse> refund(@RequestHeader("Idempotency-Key") UUID key,
            @Valid @RequestBody RefundRequest request) {
        Created created = refunds.refund(key, request.gatewayTransactionRef(), request.amount());
        SimulatedRefund refund = created.refund();
        return ResponseEntity.status(created.isNew() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(new RefundResponse(refund.ref(), refund.amount(), refund.refundedAt()));
    }
}

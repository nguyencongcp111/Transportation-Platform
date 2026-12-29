package com.transportation.simulator.payment;

import com.transportation.simulator.payment.SimulatedPayment.Status;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Clock;
import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** For the bank page. No sign-in: whoever has the transaction reference plays the bank. */
@RestController
@RequestMapping("/api/simulator/payments/{ref}")
class BankController {

    enum Result { SUCCEEDED, FAILED, EXPIRED }

    record PaymentView(String gatewayTransactionRef, long amount, String description, Status status,
            long remainingSeconds) {
    }

    /** delaySeconds reports the result late; duplicateCallbacks reports it that many extra times. */
    record DecisionRequest(@NotNull Result result, @Min(0) @Max(900) Integer delaySeconds,
            @Min(0) @Max(3) Integer duplicateCallbacks) {

        DecisionRequest {
            delaySeconds = delaySeconds == null ? 0 : delaySeconds;
            duplicateCallbacks = duplicateCallbacks == null ? 0 : duplicateCallbacks;
        }
    }

    private final SimulatedPayments payments;
    private final Clock clock;

    BankController(SimulatedPayments payments, Clock clock) {
        this.payments = payments;
        this.clock = clock;
    }

    @GetMapping
    ResponseEntity<PaymentView> get(@PathVariable String ref) {
        SimulatedPayment payment = payments.find(ref);
        long left = Math.max(0, Duration.between(clock.instant(), payment.deadline()).toSeconds());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new PaymentView(payment.ref(),
                payment.amount(), payment.description(), payment.status(), left));
    }

    @PostMapping("/result")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void decide(@PathVariable String ref, @Valid @RequestBody DecisionRequest request) {
        payments.decide(ref, Status.valueOf(request.result().name()),
                Duration.ofSeconds(request.delaySeconds()), request.duplicateCallbacks());
    }
}

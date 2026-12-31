package com.transportation.booking.payment.domain;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.order.domain.BookingService;
import com.transportation.booking.order.domain.PaymentWindow;
import com.transportation.booking.order.infra.BookingRepository;
import com.transportation.booking.order.infra.BookingRepository.BookingRow;
import com.transportation.booking.payment.PaymentErrorCodes;
import com.transportation.booking.payment.api.PaymentResponse;
import com.transportation.booking.payment.api.StartPaymentRequest.Method;
import com.transportation.booking.payment.infra.PaymentGatewayClient;
import com.transportation.booking.payment.infra.PaymentGatewayClient.Answer;
import com.transportation.booking.payment.infra.PaymentRepository;
import com.transportation.booking.payment.infra.PaymentRepository.PaymentRow;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Starts payments (design §8.6): the payment is stored first, then the gateway is asked outside any transaction,
 * then its answer is stored. A payment left without an answer is picked up by the next request, under the same id.
 */
@Service
public class PaymentService {

    public record Started(PaymentResponse payment, boolean isNew) {
    }

    private record Attempt(PaymentRow payment, String bookingCode, boolean isNew) {
    }

    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final PaymentGatewayClient gateway;
    private final PaymentWindow paymentWindow;
    private final TransactionTemplate transaction;
    private final JsonMapper json;
    private final Clock clock;

    public PaymentService(BookingRepository bookings, PaymentRepository payments, PaymentGatewayClient gateway,
            PaymentWindow paymentWindow, PlatformTransactionManager transactions, JsonMapper json, Clock clock) {
        this.bookings = bookings;
        this.payments = payments;
        this.gateway = gateway;
        this.paymentWindow = paymentWindow;
        this.transaction = new TransactionTemplate(transactions);
        this.json = json;
        this.clock = clock;
    }

    /** Returns the payment that is already waiting, if there is one, so that reloading the page is harmless. */
    public Started start(UUID userId, UUID bookingId, Method method) {
        Attempt attempt = transaction.execute(tx -> open(userId, bookingId, method));
        PaymentRow payment = attempt.payment();
        if (payment.gatewayTransactionRef() == null) {
            // The payment page shows the customer the same words.
            Answer answer = gateway.create(payment.id(), payment.amount(), "Dat ve " + attempt.bookingCode(),
                    payment.gatewayDeadline());
            payment = transaction.execute(tx -> store(attempt.payment().id(), answer));
            if (answer instanceof Answer.Unavailable) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, PaymentErrorCodes.PAYMENT_GATEWAY_UNAVAILABLE,
                        "The payment gateway is not available right now.");
            }
        }
        return new Started(describe(payment, now()), attempt.isNew());
    }

    public static PaymentResponse describe(PaymentRow payment, Instant now) {
        long left = payment.isPending() ? Math.max(0, Duration.between(now, payment.gatewayDeadline()).toSeconds()) : 0;
        return new PaymentResponse(payment.id(), payment.method(), payment.amount(), payment.status(),
                payment.gatewayTransactionRef(), payment.qrPayload(), left, payment.failureReason());
    }

    private Attempt open(UUID userId, UUID bookingId, Method method) {
        BookingRow booking = bookings.lockOwned(bookingId, userId).orElseThrow(BookingService::notFound);
        Instant now = now(); // after the lock, like everywhere else
        String status = booking.statusAt(now);
        if (BookingRow.EXPIRED.equals(status)
                || BookingRow.PENDING_PAYMENT.equals(status) && !paymentWindow.isOpen(booking.expiresAt(), now)) {
            throw new ApiException(HttpStatus.CONFLICT, PaymentErrorCodes.BOOKING_EXPIRED,
                    "It is too late to pay for this booking.");
        }
        if (!BookingRow.PENDING_PAYMENT.equals(status)) {
            throw new ApiException(HttpStatus.CONFLICT, PaymentErrorCodes.BOOKING_NOT_PAYABLE,
                    "This booking does not wait for payment.");
        }
        PaymentRow latest = payments.findLatest(bookingId).orElse(null);
        if (latest != null && latest.isPending()) {
            return new Attempt(latest, booking.code(), false);
        }
        UUID paymentId = UUID.randomUUID();
        payments.insert(paymentId, bookingId, method.name(), booking.totalAmount(),
                paymentWindow.deadline(booking.expiresAt()), now);
        return new Attempt(payments.find(paymentId).orElseThrow(), booking.code(), true);
    }

    private PaymentRow store(UUID paymentId, Answer answer) {
        switch (answer) {
            case Answer.Accepted accepted ->
                    payments.accept(paymentId, accepted.gatewayTransactionRef(), accepted.qrPayload());
            case Answer.Refused refused -> payments.fail(paymentId, refused.code());
            case Answer.Unavailable unavailable -> {
                // Stays PENDING: the next request asks again.
            }
        }
        // After the payment itself: logging first locks it weakly, and two tabs doing so would deadlock.
        payments.addTransaction(paymentId, PaymentRepository.CREATE_REQUEST, null, json.writeValueAsString(answer),
                answer.httpStatus(), now());
        return payments.find(paymentId).orElseThrow();
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }
}

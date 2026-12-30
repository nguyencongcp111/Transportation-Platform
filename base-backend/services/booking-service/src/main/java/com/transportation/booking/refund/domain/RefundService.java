package com.transportation.booking.refund.domain;

import com.transportation.booking.payment.infra.PaymentGatewayClient;
import com.transportation.booking.payment.infra.PaymentGatewayClient.RefundAnswer;
import com.transportation.booking.refund.infra.RefundProperties;
import com.transportation.booking.refund.infra.RefundRepository;
import com.transportation.booking.refund.infra.RefundRepository.RefundTask;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Sends waiting refunds to the payment gateway (design §8.10 T3). Each is claimed, sent outside any transaction and
 * then settled. The gateway knows a refund by its id, so sending one again after a lost answer never pays twice.
 */
@Service
public class RefundService {

    private static final Logger log = LoggerFactory.getLogger(RefundService.class);

    private final RefundRepository refunds;
    private final PaymentGatewayClient gateway;
    private final RefundProperties properties;
    private final TransactionTemplate transaction;
    private final JsonMapper json;
    private final Clock clock;

    public RefundService(RefundRepository refunds, PaymentGatewayClient gateway, RefundProperties properties,
            PlatformTransactionManager transactions, JsonMapper json, Clock clock) {
        this.refunds = refunds;
        this.gateway = gateway;
        this.properties = properties;
        this.transaction = new TransactionTemplate(transactions);
        this.json = json;
        this.clock = clock;
    }

    /** Sends at most {@code limit} refunds that are due, one after the other; returns how many were paid back. */
    public int sendDue(int limit) {
        int done = 0;
        for (int i = 0; i < limit; i++) {
            // One at a time: with a slow gateway, the lease of a whole batch would run out before its end.
            Optional<RefundTask> claimed = refunds.claimNext(now(), properties.lease());
            if (claimed.isEmpty()) {
                break;
            }
            RefundTask task = claimed.get();
            try {
                RefundAnswer answer = gateway.refund(task.id(), task.gatewayTransactionRef(), task.amount());
                if (Boolean.TRUE.equals(transaction.execute(tx -> settle(task, answer)))) {
                    done++;
                }
            } catch (RuntimeException e) {
                log.error("Could not handle refund {}; it is tried again once its lease ends", task.id(), e);
            }
        }
        return done;
    }

    /** True when the money went back. */
    private boolean settle(RefundTask task, RefundAnswer answer) {
        Instant now = now();
        boolean recorded = switch (answer) {
            case RefundAnswer.Refunded refunded -> refunds.succeed(task, now);
            case RefundAnswer.Refused refused -> giveUp(task, refused.code());
            case RefundAnswer.Unavailable unavailable -> tryLater(task, now);
        };
        if (!recorded) {
            log.warn("Another worker already recorded attempt {} of refund {}", task.attemptCount() + 1, task.id());
            return false;
        }
        String gatewayRefundRef = answer instanceof RefundAnswer.Refunded refunded ? refunded.gatewayRefundRef() : null;
        refunds.addTransaction(task, outcome(answer), gatewayRefundRef, json.writeValueAsString(answer), now);
        return answer instanceof RefundAnswer.Refunded;
    }

    private boolean tryLater(RefundTask task, Instant now) {
        List<Duration> waits = properties.backoff();
        if (task.attemptCount() >= waits.size()) {
            return giveUp(task, "GATEWAY_UNAVAILABLE");
        }
        return refunds.retryAt(task, now.plus(waits.get(task.attemptCount())), "GATEWAY_UNAVAILABLE");
    }

    private boolean giveUp(RefundTask task, String error) {
        log.error("Refund {} needs manual review after attempt {}: {}", task.id(), task.attemptCount() + 1, error);
        return refunds.giveUp(task, error);
    }

    private static String outcome(RefundAnswer answer) {
        return switch (answer) {
            case RefundAnswer.Refunded refunded -> "SUCCEEDED";
            case RefundAnswer.Refused refused -> "REFUSED";
            case RefundAnswer.Unavailable unavailable -> "UNAVAILABLE";
        };
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }
}

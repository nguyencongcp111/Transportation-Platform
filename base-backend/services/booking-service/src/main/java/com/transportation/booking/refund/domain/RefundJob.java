package com.transportation.booking.refund.domain;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Runs {@link RefundService} on a schedule; tests switch it off and call the service themselves. */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "booking.refund.enabled", havingValue = "true")
public class RefundJob {

    private static final Logger log = LoggerFactory.getLogger(RefundJob.class);
    private static final int BATCH = 20;

    private final RefundService refunds;

    public RefundJob(RefundService refunds) {
        this.refunds = refunds;
    }

    @Scheduled(fixedDelayString = "${booking.refund.interval}")
    void run() {
        int done = refunds.sendDue(BATCH);
        if (done > 0) {
            log.info("Refunded {} payments", done);
        }
    }
}

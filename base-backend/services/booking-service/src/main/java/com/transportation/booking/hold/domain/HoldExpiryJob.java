package com.transportation.booking.hold.domain;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Runs {@link HoldExpiryService} on a schedule; tests switch it off and call the service themselves. */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "booking.expiry-job.enabled", havingValue = "true")
public class HoldExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(HoldExpiryJob.class);
    private static final int BATCH = 100;

    private final HoldExpiryService expiry;

    public HoldExpiryJob(HoldExpiryService expiry) {
        this.expiry = expiry;
    }

    @Scheduled(fixedDelayString = "${booking.expiry-job.interval}")
    void run() {
        int expired = expiry.expireDue(BATCH);
        if (expired > 0) {
            log.info("Expired {} overdue seat holds", expired);
        }
    }
}

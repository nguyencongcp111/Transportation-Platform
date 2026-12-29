package com.transportation.booking.order.domain;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Runs {@link BookingExpiryService} on the same schedule as the job for holds without a booking. */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "booking.expiry-job.enabled", havingValue = "true")
public class BookingExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(BookingExpiryJob.class);
    private static final int BATCH = 100;

    private final BookingExpiryService expiry;

    public BookingExpiryJob(BookingExpiryService expiry) {
        this.expiry = expiry;
    }

    @Scheduled(fixedDelayString = "${booking.expiry-job.interval}")
    void run() {
        int expired = expiry.expireDue(BATCH);
        if (expired > 0) {
            log.info("Expired {} unpaid bookings", expired);
        }
    }
}

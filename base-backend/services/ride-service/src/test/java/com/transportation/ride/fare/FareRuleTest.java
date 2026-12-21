package com.transportation.ride.fare;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.transportation.ride.FixedClockConfig;
import com.transportation.ride.TestcontainersConfiguration;
import com.transportation.ride.common.error.ApiException;
import com.transportation.ride.fare.api.NewFareRuleRequest;
import com.transportation.ride.fare.domain.FareRule;
import com.transportation.ride.fare.domain.FareService;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class FareRuleTest {

    static final NewFareRuleRequest REQUEST = new NewFareRuleRequest(13000L, 12000L, 600L, 26000L);

    @Autowired
    FareService fares;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    TransactionTemplate transactions;

    @AfterEach
    void removeAddedVersions() {
        jdbc.update("delete from fare_rule where version > 1");
    }

    /**
     * Forces a real overlap (the CI runner once ran the two calls one after the other, which legitimately
     * creates version 3): A inserts version 2 and keeps its transaction open; B computes the same next version
     * and blocks on the unique index; only once PostgreSQL shows B waiting on a lock does A commit.
     */
    @Test
    void concurrentVersionsDoNotOverwrite() throws Exception {
        CountDownLatch inserted = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        CompletableFuture<FareRule> first = CompletableFuture.supplyAsync(() -> transactions.execute(status -> {
            FareRule rule = fares.addVersion("TAXI_4", REQUEST, UUID.randomUUID());
            inserted.countDown();
            await(release);
            return rule;
        }));
        assertThat(inserted.await(10, TimeUnit.SECONDS)).isTrue();
        CompletableFuture<FareRule> second = CompletableFuture.supplyAsync(
                () -> fares.addVersion("TAXI_4", REQUEST, UUID.randomUUID()));
        waitUntilABackendWaitsOnALock();
        release.countDown();

        assertThat(first.get(10, TimeUnit.SECONDS).getVersion()).isEqualTo(2);
        assertThatThrownBy(() -> second.get(10, TimeUnit.SECONDS))
                .isInstanceOf(ExecutionException.class)
                .cause().isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).code()).isEqualTo("FARE_RULE_CONFLICT"));
        Integer rows = jdbc.queryForObject("select count(*) from fare_rule f join taxi_vehicle_type t "
                + "on t.id = f.vehicle_type_id where t.code = 'TAXI_4'", Integer.class);
        assertThat(rows).isEqualTo(2);
    }

    private void waitUntilABackendWaitsOnALock() throws InterruptedException {
        Instant deadline = Instant.now().plus(Duration.ofSeconds(10));
        while (Instant.now().isBefore(deadline)) {
            Integer waiting = jdbc.queryForObject(
                    "select count(*) from pg_stat_activity where wait_event_type = 'Lock'", Integer.class);
            if (waiting != null && waiting > 0) {
                return;
            }
            Thread.sleep(20);
        }
        throw new AssertionError("the second insert never waited on the first one's lock");
    }

    private static void await(CountDownLatch latch) {
        try {
            if (!latch.await(10, TimeUnit.SECONDS)) {
                throw new IllegalStateException("not released");
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}

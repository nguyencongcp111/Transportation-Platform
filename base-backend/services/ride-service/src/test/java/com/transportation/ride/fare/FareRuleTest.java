package com.transportation.ride.fare;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.ride.FixedClockConfig;
import com.transportation.ride.TestcontainersConfiguration;
import com.transportation.ride.common.error.ApiException;
import com.transportation.ride.fare.api.NewFareRuleRequest;
import com.transportation.ride.fare.domain.FareRule;
import com.transportation.ride.fare.domain.FareService;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class FareRuleTest {

    @Autowired
    FareService fares;

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void removeAddedVersions() {
        jdbc.update("delete from fare_rule where version > 1");
    }

    @Test
    void concurrentVersionsDoNotOverwrite() throws Exception {
        NewFareRuleRequest request = new NewFareRuleRequest(13000L, 12000L, 600L, 26000L);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<FareRule>> results = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            results.add(pool.submit(() -> {
                start.await();
                return fares.addVersion("TAXI_4", request, UUID.randomUUID());
            }));
        }
        start.countDown();
        int created = 0;
        int conflicts = 0;
        for (Future<FareRule> result : results) {
            try {
                assertThat(result.get().getVersion()).isEqualTo(2);
                created++;
            } catch (java.util.concurrent.ExecutionException e) {
                assertThat(e.getCause()).isInstanceOf(ApiException.class);
                assertThat(((ApiException) e.getCause()).code()).isEqualTo("FARE_RULE_CONFLICT");
                conflicts++;
            }
        }
        pool.shutdown();
        assertThat(created).isEqualTo(1);
        assertThat(conflicts).isEqualTo(1);
        Integer rows = jdbc.queryForObject("select count(*) from fare_rule f join taxi_vehicle_type t "
                + "on t.id = f.vehicle_type_id where t.code = 'TAXI_4'", Integer.class);
        assertThat(rows).isEqualTo(2);
    }
}

package com.transportation.ride.driver;

import static com.transportation.ride.driver.DriverRequests.profile;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.transportation.ride.FixedClockConfig;
import com.transportation.ride.TestcontainersConfiguration;
import com.transportation.ride.support.TestJwtConfig;
import com.transportation.ride.support.TestTokens;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** First submissions sent at the same moment, e.g. from a double click. Not transactional: each thread needs its own. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class DriverSubmitRaceTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @RepeatedTest(5)
    void sameUserSubmittingTwiceKeepsOneProfile(RepetitionInfo run) throws Exception {
        UUID user = UUID.randomUUID();
        String body = profile("30R-%05d".formatted(20000 + run.getCurrentRepetition()));
        CountDownLatch start = new CountDownLatch(1);
        Callable<Integer> submit = () -> {
            start.await();
            return mvc.perform(put("/api/drivers/me").header("Authorization", TestTokens.bearer(user, "driver"))
                    .contentType(APPLICATION_JSON).content(body)).andReturn().getResponse().getStatus();
        };
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> first = pool.submit(submit);
            Future<Integer> second = pool.submit(submit);
            start.countDown();
            assertThat(List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(201, 200);
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("select count(*) from driver where user_id = ?", Integer.class, user))
                .isEqualTo(1);
    }
}

package com.transportation.transport.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.StubBooking;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** An administrator approves or rejects a provider application (task 15, design §12.4 step 2). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class ProviderReviewTest {

    static final UUID ADMIN = UUID.fromString("00000000-0000-0000-0000-0000000000a9");

    /** Fake identity-service: records the role grants transport-service sends. */
    static final StubBooking identity = new StubBooking();

    @DynamicPropertySource
    static void identityUrl(DynamicPropertyRegistry registry) {
        registry.add("transport.identity.base-url", identity::url);
    }

    @AfterAll
    static void stop() {
        identity.close();
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    record Application(UUID providerId, UUID applicant, long version) {
    }

    @BeforeEach
    void setUp() {
        identity.reset();
        identity.on("/internal/users/", r -> new StubBooking.Reply(204, ""));
        jdbc.update("delete from provider_staff where provider_id in"
                + " (select id from provider where applicant_user_id is not null)");
        jdbc.update("delete from cancellation_policy where provider_id in"
                + " (select id from provider where applicant_user_id is not null)");
        jdbc.update("delete from provider where applicant_user_id is not null");
    }

    Application apply() throws Exception {
        UUID applicant = UUID.randomUUID();
        String body = mvc.perform(put("/api/providers/me/application")
                        .header("Authorization", TestTokens.bearer(applicant, "customer"))
                        .contentType(APPLICATION_JSON)
                        .content(ProviderRequests.application("Nhà xe Hoàng Long", ProviderRequests.taxCode())))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Number version = JsonPath.read(body, "$.version");
        return new Application(UUID.fromString(JsonPath.read(body, "$.providerId")), applicant, version.longValue());
    }

    ResultActions approve(Application a, long version) throws Exception {
        return mvc.perform(post("/api/providers/{id}/approve", a.providerId())
                .header("Authorization", TestTokens.bearer(ADMIN, "admin")).contentType(APPLICATION_JSON)
                .content("{\"expectedVersion\":%d}".formatted(version)));
    }

    ResultActions reject(Application a, long version, String reason) throws Exception {
        return mvc.perform(post("/api/providers/{id}/reject", a.providerId())
                .header("Authorization", TestTokens.bearer(ADMIN, "admin")).contentType(APPLICATION_JSON)
                .content(reason == null ? "{\"expectedVersion\":%d}".formatted(version)
                        : "{\"reason\":\"%s\",\"expectedVersion\":%d}".formatted(reason, version)));
    }

    String providerStatus(UUID providerId) {
        return jdbc.queryForObject("select status from provider where id = ?", String.class, providerId);
    }

    int count(String table, UUID providerId) {
        return jdbc.queryForObject("select count(*) from " + table + " where provider_id = ?", Integer.class,
                providerId);
    }

    @Test
    void adminListsPendingOldestFirst() throws Exception {
        Application late = apply();
        Application early = apply();
        Application middle = apply();
        jdbc.update("update provider set submitted_at = ? where id = ?",
                Timestamp.from(FixedClockConfig.NOW.minusSeconds(60)), late.providerId());
        jdbc.update("update provider set submitted_at = ? where id = ?",
                Timestamp.from(FixedClockConfig.NOW.minusSeconds(300)), early.providerId());
        jdbc.update("update provider set submitted_at = ? where id = ?",
                Timestamp.from(FixedClockConfig.NOW.minusSeconds(120)), middle.providerId());
        mvc.perform(get("/api/providers").param("status", "PENDING")
                        .header("Authorization", TestTokens.bearer(ADMIN, "admin")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].providerId").value(early.providerId().toString()))
                .andExpect(jsonPath("$.content[1].providerId").value(middle.providerId().toString()))
                .andExpect(jsonPath("$.content[2].providerId").value(late.providerId().toString()))
                .andExpect(jsonPath("$.content[0].status").value("PENDING"))
                .andExpect(jsonPath("$.content[0].taxCode").isNotEmpty());
        mvc.perform(get("/api/providers").param("size", "101")
                        .header("Authorization", TestTokens.bearer(ADMIN, "admin")))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void adminSeesApplicationDetail() throws Exception {
        Application a = apply();
        mvc.perform(get("/api/providers/{id}", a.providerId()).header("Authorization", TestTokens.bearer(ADMIN, "admin")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Nhà xe Hoàng Long"))
                .andExpect(jsonPath("$.version").value(a.version()));
    }

    @Test
    void approveMakesApplicantManagerGrantsRoleAndCreatesPolicy() throws Exception {
        Application a = apply();
        approve(a, a.version())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.reviewedAt").value(FixedClockConfig.NOW.toString()));
        assertThat(jdbc.queryForObject("select reviewed_by from provider where id = ?", UUID.class, a.providerId()))
                .isEqualTo(ADMIN);
        assertThat(jdbc.queryForObject("select position from provider_staff where provider_id = ? and user_id = ?",
                String.class, a.providerId(), a.applicant())).isEqualTo("MANAGER");
        String rules = jdbc.queryForObject("select rules::text from cancellation_policy where provider_id = ?",
                String.class, a.providerId());
        assertThat(rules).contains("\"hoursBeforeDeparture\": 24", "\"refundPercent\": 90",
                "\"hoursBeforeDeparture\": 4", "\"refundPercent\": 50");
        List<StubBooking.Request> grants = identity.requestsTo("/internal/users/");
        assertThat(grants).hasSize(1);
        assertThat(grants.getFirst().method()).isEqualTo("POST");
        assertThat(grants.getFirst().path()).isEqualTo("/internal/users/" + a.applicant() + "/roles");
        assertThat(grants.getFirst().body()).contains("\"provider\"");
        assertThat(grants.getFirst().headers()).containsEntry("x-internal-token", "test-identity-token");
    }

    @Test
    void rejectRequiresReason() throws Exception {
        Application a = apply();
        reject(a, a.version(), null)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("reason"));
        reject(a, a.version(), "Thiếu giấy phép kinh doanh vận tải")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Thiếu giấy phép kinh doanh vận tải"));
        assertThat(identity.requests()).isEmpty();
        assertThat(count("provider_staff", a.providerId())).isZero();
    }

    @Test
    void staleVersionIsRejected() throws Exception {
        Application a = apply();
        approve(a, a.version() - 1)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PROVIDER_APPLICATION_CHANGED"));
        assertThat(providerStatus(a.providerId())).isEqualTo("PENDING");
        assertThat(identity.requests()).isEmpty();
    }

    @Test
    void reviewingTwiceReturns409() throws Exception {
        Application a = apply();
        String body = approve(a, a.version()).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString();
        Number version = JsonPath.read(body, "$.version");
        reject(a, version.longValue(), "Đổi ý")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PROVIDER_NOT_PENDING"));
        assertThat(providerStatus(a.providerId())).isEqualTo("APPROVED");
    }

    @Test
    void concurrentApproveAndRejectOnlyOneWins() throws Exception {
        Application a = apply();
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<Integer>> results = new ArrayList<>();
            results.add(pool.submit(() -> {
                start.await();
                return approve(a, a.version()).andReturn().getResponse().getStatus();
            }));
            results.add(pool.submit(() -> {
                start.await();
                return reject(a, a.version(), "Thiếu giấy tờ").andReturn().getResponse().getStatus();
            }));
            start.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> r : results) {
                statuses.add(r.get());
            }
            assertThat(statuses).containsExactlyInAnyOrder(200, 409);
        } finally {
            pool.shutdownNow();
        }
        String finalStatus = providerStatus(a.providerId());
        assertThat(count("provider_staff", a.providerId())).isEqualTo(finalStatus.equals("APPROVED") ? 1 : 0);
        if (finalStatus.equals("APPROVED")) {
            assertThat(jdbc.queryForObject("select rejection_reason from provider where id = ?", String.class,
                    a.providerId())).isNull();
        }
    }

    @Test
    void identityDownKeepsApplicationPending() throws Exception {
        Application a = apply();
        identity.down(true);
        approve(a, a.version())
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("IDENTITY_UNAVAILABLE"));
        assertThat(providerStatus(a.providerId())).isEqualTo("PENDING");
        assertThat(count("provider_staff", a.providerId())).isZero();
        assertThat(count("cancellation_policy", a.providerId())).isZero();
        identity.down(false);
        approve(a, a.version()).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
    }

    @Test
    void nonAdminGets403() throws Exception {
        for (String role : List.of("customer", "provider")) {
            mvc.perform(get("/api/providers").header("Authorization", TestTokens.bearer(UUID.randomUUID(), role)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        }
    }

    @Test
    void unknownProviderGets404() throws Exception {
        mvc.perform(get("/api/providers/{id}", UUID.randomUUID()).header("Authorization", TestTokens.bearer(ADMIN, "admin")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PROVIDER_NOT_FOUND"));
        approve(new Application(UUID.randomUUID(), UUID.randomUUID(), 0), 0)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PROVIDER_NOT_FOUND"));
    }
}

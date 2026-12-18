package com.transportation.ride.driver;

import static com.transportation.ride.driver.DriverRequests.profile;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.ride.FixedClockConfig;
import com.transportation.ride.TestcontainersConfiguration;
import com.transportation.ride.common.error.ApiException;
import com.transportation.ride.driver.api.SubmitDriverProfileRequest;
import com.transportation.ride.driver.api.VehicleRequest;
import com.transportation.ride.driver.domain.DriverProfileService;
import com.transportation.ride.driver.domain.DriverReviewService;
import com.transportation.ride.support.TestJwtConfig;
import com.transportation.ride.support.TestTokens;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class DriverReviewTest {

    static final UUID ADMIN = UUID.fromString("00000000-0000-0000-0000-0000000000a9");

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    DriverReviewService reviews;

    @Autowired
    DriverProfileService profiles;

    @BeforeEach
    void cleanDrivers() {
        jdbc.update("delete from driver_vehicle");
        jdbc.update("delete from driver");
    }

    UUID submit(String plate) throws Exception {
        String body = mvc.perform(put("/api/drivers/me")
                        .header("Authorization", TestTokens.bearer(UUID.randomUUID(), "driver"))
                        .contentType(APPLICATION_JSON).content(profile(plate)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(body, "$.driverId"));
    }

    ResultActions asAdmin(org.springframework.test.web.servlet.RequestBuilder request) throws Exception {
        return mvc.perform(request);
    }

    static String admin() {
        return TestTokens.bearer(ADMIN, "admin");
    }

    long version(UUID driver) {
        return jdbc.queryForObject("select version from driver where id = ?", Long.class, driver);
    }

    String versionBody(UUID driver) {
        return "{\"expectedVersion\":" + version(driver) + "}";
    }

    String rejectBody(UUID driver, String reason) {
        return "{\"reason\":\"" + reason + "\",\"expectedVersion\":" + version(driver) + "}";
    }

    @Test
    void adminListsPendingProfilesOldestFirst() throws Exception {
        UUID late = submit("30A-100.01");
        UUID early = submit("30A-100.02");
        UUID middle = submit("30A-100.03");
        jdbc.update("update driver set submitted_at = ? where id = ?", Timestamp.from(FixedClockConfig.NOW.minusSeconds(60)), late);
        jdbc.update("update driver set submitted_at = ? where id = ?", Timestamp.from(FixedClockConfig.NOW.minusSeconds(300)), early);
        jdbc.update("update driver set submitted_at = ? where id = ?", Timestamp.from(FixedClockConfig.NOW.minusSeconds(120)), middle);
        mvc.perform(get("/api/drivers?status=PENDING").header("Authorization", admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[0].driverId").value(early.toString()))
                .andExpect(jsonPath("$.content[1].driverId").value(middle.toString()))
                .andExpect(jsonPath("$.content[0].plateNumber").value("30A-100.02"))
                .andExpect(jsonPath("$.content[0].vehicleTypeCode").value("TAXI_4"))
                .andExpect(jsonPath("$.first").value(true));
        mvc.perform(get("/api/drivers?size=101").header("Authorization", admin()))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void approveSetsReviewerAndVehicle() throws Exception {
        UUID driver = submit("30A-200.01");
        mvc.perform(post("/api/drivers/{id}/approve", driver).header("Authorization", admin()).contentType(APPLICATION_JSON).content(versionBody(driver)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.reviewedAt").value(FixedClockConfig.NOW.toString()));
        assertThat(jdbc.queryForObject("select reviewed_by from driver where id = ?", UUID.class, driver)).isEqualTo(ADMIN);
        assertThat(jdbc.queryForObject("select status from driver_vehicle where driver_id = ?", String.class, driver))
                .isEqualTo("APPROVED");
        mvc.perform(get("/api/drivers/{id}", driver).header("Authorization", admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vehicle.plateNumber").value("30A-200.01"));
    }

    @Test
    void rejectRequiresReason() throws Exception {
        UUID driver = submit("30A-300.01");
        mvc.perform(post("/api/drivers/{id}/reject", driver).header("Authorization", admin())
                        .contentType(APPLICATION_JSON).content(rejectBody(driver, "")))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("reason"));
        mvc.perform(post("/api/drivers/{id}/reject", driver).header("Authorization", admin())
                        .contentType(APPLICATION_JSON).content(rejectBody(driver, "Ảnh giấy phép mờ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Ảnh giấy phép mờ"));
        assertThat(jdbc.queryForObject("select status from driver_vehicle where driver_id = ?", String.class, driver))
                .isEqualTo("REJECTED");
    }

    @Test
    void reviewingTwiceReturns409() throws Exception {
        UUID driver = submit("30A-400.01");
        mvc.perform(post("/api/drivers/{id}/approve", driver).header("Authorization", admin()).contentType(APPLICATION_JSON).content(versionBody(driver))).andExpect(status().isOk());
        mvc.perform(post("/api/drivers/{id}/reject", driver).header("Authorization", admin())
                        .contentType(APPLICATION_JSON).content(rejectBody(driver, "x")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DRIVER_NOT_PENDING"));
        assertThat(jdbc.queryForObject("select status from driver where id = ?", String.class, driver))
                .isEqualTo("APPROVED");
    }

    @Test
    void unknownDriverReturns404() throws Exception {
        mvc.perform(post("/api/drivers/{id}/approve", UUID.randomUUID()).header("Authorization", admin())
                        .contentType(APPLICATION_JSON).content("{\"expectedVersion\":0}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("DRIVER_PROFILE_NOT_FOUND"));
    }

    int[] race(Callable<?> first, Callable<?> second) throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<?>> results = new ArrayList<>();
        for (Callable<?> task : List.of(first, second)) {
            results.add(pool.submit(() -> {
                start.await();
                return task.call();
            }));
        }
        start.countDown();
        int ok = 0;
        int conflicts = 0;
        for (Future<?> result : results) {
            try {
                result.get();
                ok++;
            } catch (ExecutionException e) {
                assertThat(e.getCause()).isInstanceOf(ApiException.class);
                assertThat(((ApiException) e.getCause()).code()).isEqualTo("DRIVER_NOT_PENDING");
                conflicts++;
            }
        }
        pool.shutdown();
        return new int[] {ok, conflicts};
    }

    @Test
    void concurrentApprovalsOnlyOneWins() throws Exception {
        UUID driver = submit("30A-500.01");
        long v = version(driver);
        int[] outcome = race(() -> reviews.approve(driver, v, ADMIN), () -> reviews.approve(driver, v, ADMIN));
        assertThat(outcome).containsExactly(1, 1);
        assertThat(jdbc.queryForObject("select status from driver where id = ?", String.class, driver))
                .isEqualTo("APPROVED");
    }

    @Test
    void concurrentApproveAndRejectOnlyOneWins() throws Exception {
        UUID driver = submit("30A-600.01");
        long v = version(driver);
        int[] outcome = race(() -> reviews.approve(driver, v, ADMIN), () -> reviews.reject(driver, v, ADMIN, "Sai thông tin"));
        assertThat(outcome).containsExactly(1, 1);
        String status = jdbc.queryForObject("select status from driver where id = ?", String.class, driver);
        String reason = jdbc.queryForObject("select rejection_reason from driver where id = ?", String.class, driver);
        if (status.equals("APPROVED")) {
            assertThat(reason).isNull();
        } else {
            assertThat(status).isEqualTo("REJECTED");
            assertThat(reason).isEqualTo("Sai thông tin");
        }
    }

    @Test
    void driverCannotUseAdminEndpoints() throws Exception {
        UUID driver = submit("30A-700.01");
        mvc.perform(get("/api/drivers").header("Authorization", TestTokens.bearer(UUID.randomUUID(), "driver")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(post("/api/drivers/{id}/approve", driver).header("Authorization", TestTokens.bearer(UUID.randomUUID(), "driver"))
                        .contentType(APPLICATION_JSON).content(versionBody(driver)))
                .andExpect(status().isForbidden());
    }

    /** Review Focus 2: a resubmission racing an approval never overwrites the approved profile, and never 500s. */
    @Test
    void resubmissionRacingApprovalNeverOverwritesApprovedProfile() throws Exception {
        for (int round = 0; round < 5; round++) {
            UUID user = UUID.randomUUID();
            String plate = "29A-80" + round + ".01";
            SubmitDriverProfileRequest first = new SubmitDriverProfileRequest("Tài Xế", "0901234567", "GPLX-1",
                    new VehicleRequest(plate, "Toyota Vios", "Trắng", "TAXI_4"));
            UUID driver = profiles.submit(user, first).profile().driver().getId();
            SubmitDriverProfileRequest changed = new SubmitDriverProfileRequest("Tên Mới", "0901234567", "GPLX-2",
                    new VehicleRequest(plate, "Kia Morning", "Đỏ", "TAXI_4"));
            CountDownLatch start = new CountDownLatch(1);
            ExecutorService pool = Executors.newFixedThreadPool(2);
            long v = version(driver);
            Future<?> approve = pool.submit(() -> { start.await(); return reviews.approve(driver, v, ADMIN); });
            Future<?> resubmit = pool.submit(() -> { start.await(); return profiles.submit(user, changed); });
            start.countDown();
            for (Future<?> f : List.of(approve, resubmit)) {
                try {
                    f.get();
                } catch (ExecutionException e) {
                    assertThat(e.getCause()).as("only domain conflicts, never a 500").isInstanceOf(ApiException.class);
                    assertThat(((ApiException) e.getCause()).code()).isIn("DRIVER_PROFILE_LOCKED", "DRIVER_NOT_PENDING", "DRIVER_PROFILE_CHANGED");
                }
            }
            pool.shutdown();
            String status = jdbc.queryForObject("select status from driver where id = ?", String.class, driver);
            String name = jdbc.queryForObject("select full_name from driver where id = ?", String.class, driver);
            String vehicle = jdbc.queryForObject("select status from driver_vehicle where driver_id = ?", String.class, driver);
            assertThat(vehicle).as("vehicle follows the profile").isEqualTo(status);
            if (status.equals("APPROVED")) {
                assertThat(jdbc.queryForObject("select reviewed_by from driver where id = ?", UUID.class, driver)).isEqualTo(ADMIN);
                assertThat(name).as("only the version the admin reviewed is approved").isEqualTo("Tài Xế");
            } else {
                assertThat(status).isEqualTo("PENDING");
                assertThat(name).isEqualTo("Tên Mới");
            }
        }
    }

    /** Final review #1: an approval is tied to the version the admin reviewed. */
    @Test
    void approvingAStaleVersionReturns409AndKeepsThePendingProfile() throws Exception {
        UUID user = UUID.randomUUID();
        String first = mvc.perform(put("/api/drivers/me").header("Authorization", TestTokens.bearer(user, "driver"))
                        .contentType(APPLICATION_JSON).content(profile("30A-900.01")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        UUID driver = UUID.fromString(JsonPath.read(first, "$.driverId"));
        Number reviewed = JsonPath.read(mvc.perform(get("/api/drivers/{id}", driver).header("Authorization", admin()))
                .andReturn().getResponse().getContentAsString(), "$.version");
        mvc.perform(put("/api/drivers/me").header("Authorization", TestTokens.bearer(user, "driver"))
                        .contentType(APPLICATION_JSON).content(profile("0909999999", "30A-900.01", "TAXI_7")))
                .andExpect(status().isOk());
        mvc.perform(post("/api/drivers/{id}/approve", driver).header("Authorization", admin())
                        .contentType(APPLICATION_JSON).content("{\"expectedVersion\":" + reviewed + "}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DRIVER_PROFILE_CHANGED"));
        mvc.perform(post("/api/drivers/{id}/reject", driver).header("Authorization", admin())
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"x\",\"expectedVersion\":" + reviewed + "}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DRIVER_PROFILE_CHANGED"));
        assertThat(jdbc.queryForObject("select status from driver where id = ?", String.class, driver))
                .isEqualTo("PENDING");
    }
}

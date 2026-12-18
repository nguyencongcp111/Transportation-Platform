package com.transportation.ride.driver;

import static com.transportation.ride.driver.DriverRequests.profile;
import static org.hamcrest.Matchers.hasItems;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.ride.FixedClockConfig;
import com.transportation.ride.TestcontainersConfiguration;
import com.transportation.ride.support.TestJwtConfig;
import com.transportation.ride.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import jakarta.persistence.EntityManager;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
@Transactional
class DriverProfileTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    EntityManager entityManager;

    ResultActions submit(UUID user, String body) throws Exception {
        return mvc.perform(put("/api/drivers/me").header("Authorization", TestTokens.bearer(user, "customer", "driver"))
                .contentType(APPLICATION_JSON).content(body));
    }

    ResultActions mine(UUID user) throws Exception {
        return mvc.perform(get("/api/drivers/me").header("Authorization", TestTokens.bearer(user, "driver")));
    }

    void setStatus(UUID user, String status, String reason) {
        jdbc.update("update driver set status = ?, rejection_reason = ? where user_id = ?", status, reason, user);
        entityManager.clear(); // the request shares the test transaction; reload what JDBC changed
    }

    @Test
    void noProfileReturns404() throws Exception {
        mine(UUID.randomUUID())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("DRIVER_PROFILE_NOT_FOUND"));
    }

    @Test
    void firstSubmissionCreatesPendingOfflineProfile() throws Exception {
        UUID user = UUID.randomUUID();
        submit(user, profile("30A-111.11"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.driverId").isNotEmpty())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.availability").value("OFFLINE"))
                .andExpect(jsonPath("$.submittedAt").value(FixedClockConfig.NOW.toString()))
                .andExpect(jsonPath("$.vehicle.plateNumber").value("30A-111.11"))
                .andExpect(jsonPath("$.vehicle.vehicleTypeCode").value("TAXI_4"))
                .andExpect(jsonPath("$.vehicle.vehicleTypeName").value("Taxi 4 chỗ"));
        mine(user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Nguyễn Văn Tài"))
                .andExpect(jsonPath("$.licenseNumber").value("GPLX-0001"))
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void customerWithoutDriverRoleGets403() throws Exception {
        mvc.perform(put("/api/drivers/me").header("Authorization", TestTokens.bearer(UUID.randomUUID(), "customer"))
                        .contentType(APPLICATION_JSON).content(profile("30A-222.22")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void samePlateWrittenDifferentlyIsRejectedForAnotherDriver() throws Exception {
        submit(UUID.randomUUID(), profile("30a-123.45")).andExpect(status().isCreated());
        submit(UUID.randomUUID(), profile("30A 12345"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PLATE_ALREADY_REGISTERED"));
    }

    @Test
    void resubmittingOwnPlateIsAllowed() throws Exception {
        UUID user = UUID.randomUUID();
        submit(user, profile("30a-123.45")).andExpect(status().isCreated());
        submit(user, profile("30A12345"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vehicle.plateNumber").value("30A12345"));
    }

    @Test
    void resubmissionAfterRejectionClearsReasonAndReturnsToPending() throws Exception {
        UUID user = UUID.randomUUID();
        submit(user, profile("30A-333.33")).andExpect(status().isCreated());
        setStatus(user, "REJECTED", "Ảnh giấy phép mờ");
        mine(user).andExpect(jsonPath("$.rejectionReason").value("Ảnh giấy phép mờ"));
        submit(user, profile("30A-333.33"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.rejectionReason").doesNotExist());
    }

    @Test
    void approvedProfileIsLocked() throws Exception {
        UUID user = UUID.randomUUID();
        submit(user, profile("30A-444.44")).andExpect(status().isCreated());
        setStatus(user, "APPROVED", null);
        submit(user, profile("30A-444.44"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DRIVER_PROFILE_LOCKED"));
    }

    @Test
    void invalidInputReturns422() throws Exception {
        submit(UUID.randomUUID(), profile("123", "ABC", "TAXI_4"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field", hasItems("phone", "vehicle.plateNumber")));
        submit(UUID.randomUUID(), profile("0901234567", "30A-555.55", "TAXI_9"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VEHICLE_TYPE_NOT_FOUND"));
    }
}

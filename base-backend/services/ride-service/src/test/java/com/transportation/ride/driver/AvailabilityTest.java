package com.transportation.ride.driver;

import static com.transportation.ride.driver.DriverRequests.profile;
import static org.springframework.http.MediaType.APPLICATION_JSON;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class AvailabilityTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    UUID driverWithStatus(String plate, String status) throws Exception {
        UUID user = UUID.randomUUID();
        mvc.perform(put("/api/drivers/me").header("Authorization", TestTokens.bearer(user, "driver"))
                        .contentType(APPLICATION_JSON).content(profile(plate)))
                .andExpect(status().isCreated());
        jdbc.update("update driver set status = ? where user_id = ?", status, user);
        return user;
    }

    ResultActions setAvailable(UUID user, boolean available) throws Exception {
        return mvc.perform(put("/api/drivers/me/availability").header("Authorization", TestTokens.bearer(user, "driver"))
                .contentType(APPLICATION_JSON).content("{\"available\":" + available + "}"));
    }

    @Test
    void approvedDriverTogglesAvailability() throws Exception {
        UUID user = driverWithStatus("51F-100.01", "APPROVED");
        setAvailable(user, true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.availability").value("AVAILABLE"));
        setAvailable(user, true).andExpect(status().isOk()).andExpect(jsonPath("$.availability").value("AVAILABLE"));
        setAvailable(user, false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.availability").value("OFFLINE"));
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                        "select availability_changed_at from driver where user_id = ?", java.sql.Timestamp.class, user)
                .toInstant()).isEqualTo(FixedClockConfig.NOW);
    }

    @Test
    void pendingOrRejectedDriverCannotGoAvailable() throws Exception {
        for (String status : new String[] {"PENDING", "REJECTED"}) {
            UUID user = driverWithStatus(status.equals("PENDING") ? "51F-200.01" : "51F-200.02", status);
            setAvailable(user, true)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.code").value("DRIVER_NOT_APPROVED"));
            org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                    "select availability from driver where user_id = ?", String.class, user)).isEqualTo("OFFLINE");
        }
    }

    @Test
    void noProfileReturns404() throws Exception {
        setAvailable(UUID.randomUUID(), true)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("DRIVER_PROFILE_NOT_FOUND"));
    }
}

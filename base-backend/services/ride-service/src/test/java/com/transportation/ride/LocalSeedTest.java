package com.transportation.ride;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.ride.support.TestJwtConfig;
import com.transportation.ride.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

class LocalSeedTest {

    /** driver@demo.local in the identity-service local seed. */
    static final UUID DEMO_DRIVER_USER = UUID.fromString("00000000-0000-0000-0000-00000000a003");
    static final UUID DEMO_DRIVER_ID = UUID.fromString("00000000-0000-0000-0000-0000000000f1");

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    @ActiveProfiles({"test", "local-seed"})
    @Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
    class WithSeed {

        @Autowired
        MockMvc mvc;

        @Test
        void demoDriverIsApprovedWithVehicle() throws Exception {
            String driver = TestTokens.bearer(DEMO_DRIVER_USER, "driver");
            mvc.perform(get("/api/drivers/me").header("Authorization", driver))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.driverId").value(DEMO_DRIVER_ID.toString()))
                    .andExpect(jsonPath("$.fullName").value("Tài xế Demo"))
                    .andExpect(jsonPath("$.status").value("APPROVED"))
                    .andExpect(jsonPath("$.availability").value("OFFLINE"))
                    .andExpect(jsonPath("$.vehicle.plateNumber").value("30A-123.45"))
                    .andExpect(jsonPath("$.vehicle.vehicleTypeCode").value("TAXI_4"));
            mvc.perform(put("/api/drivers/me/availability").header("Authorization", driver)
                            .contentType(APPLICATION_JSON).content("{\"available\":true}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.availability").value("AVAILABLE"));
        }
    }

    @Nested
    @SpringBootTest
    @ActiveProfiles("test")
    @Import(TestcontainersConfiguration.class)
    class WithoutSeed {

        @Autowired
        JdbcTemplate jdbc;

        @Test
        void seedIsNotLoadedWithoutLocalProfile() {
            Integer rows = jdbc.queryForObject("select count(*) from driver where id = ?", Integer.class, DEMO_DRIVER_ID);
            assertThat(rows).isZero();
        }
    }
}

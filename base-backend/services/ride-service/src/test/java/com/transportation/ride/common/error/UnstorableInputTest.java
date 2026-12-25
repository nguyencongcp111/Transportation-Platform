package com.transportation.ride.common.error;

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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** PostgreSQL text cannot hold the NUL character: the caller's mistake, not a server error. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class UnstorableInputTest {

    @Autowired
    MockMvc mvc;

    @Test
    void driverProfileReturns400() throws Exception {
        mvc.perform(put("/api/drivers/me").header("Authorization", TestTokens.bearer(UUID.randomUUID(), "driver"))
                        .contentType(APPLICATION_JSON).content("""
                                {"fullName":"Nguyễn Văn Tài","phone":"0901234567","licenseNumber":"GPLX\\u00001",
                                 "vehicle":{"plateNumber":"30R-30001","makeModel":"Toyota Vios","color":"Trắng",
                                 "vehicleTypeCode":"TAXI_4"}}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }
}

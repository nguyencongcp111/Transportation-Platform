package com.transportation.transport.common.error;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.sql.SQLException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.request.ServletWebRequest;

/** PostgreSQL text cannot hold the NUL character: the caller's mistake, not a server error. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class UnstorableInputTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void stopSuggestionReturns400() throws Exception {
        mvc.perform(get("/api/stops/suggestions").param("query", "a\u0000b"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    void seatClassNameReturns400() throws Exception {
        mvc.perform(post("/api/providers/me/seat-classes")
                        .header("Authorization", ProviderFixtures.approvedProvider(jdbc).bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"A\\u0000B\",\"amenities\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    void otherDatabaseErrorsStayServerErrors() {
        var duplicate = new DataIntegrityViolationException("x", new SQLException("duplicate", "23505"));
        var response = new GlobalExceptionHandler()
                .handleDataIntegrity(duplicate, new ServletWebRequest(new MockHttpServletRequest()));
        assertThat(response.getStatusCode().value()).isEqualTo(500);
    }
}

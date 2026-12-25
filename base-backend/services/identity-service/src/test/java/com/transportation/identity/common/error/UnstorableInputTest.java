package com.transportation.identity.common.error;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.identity.TestcontainersConfiguration;
import com.transportation.identity.auth.domain.AccessTokenIssuer;
import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import com.transportation.identity.user.infra.UserRepository;
import java.time.Instant;
import java.util.Set;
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
@Import(TestcontainersConfiguration.class)
class UnstorableInputTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository users;

    @Autowired
    AccessTokenIssuer issuer;

    @Test
    void signInEmailReturns400() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"a\\u0000b@mail.com\",\"password\":\"Secret123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    void userSearchReturns400() throws Exception {
        User admin = users.saveAndFlush(User.create("n" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com",
                "$2a$10$hash", "Quản trị", Set.of(Role.ADMIN), Instant.now()));
        mvc.perform(get("/api/users").param("query", "a\u0000b")
                        .header("Authorization", "Bearer " + issuer.issue(admin).token()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }
}

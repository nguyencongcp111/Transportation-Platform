package com.transportation.identity.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItems;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.identity.TestcontainersConfiguration;
import java.net.URI;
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

/** transport-service grants the provider role when an administrator approves a provider (design §12.4). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class InternalRoleGrantTest {

    static final String TOKEN = "test-identity-token";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    record Account(UUID id, String email) {
    }

    Account register() throws Exception {
        String email = "p" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
        String body = mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"Secret123\",\"fullName\":\"Nhà Xe\"}"
                                .formatted(email)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Account(UUID.fromString(JsonPath.read(body, "$.user.id")), email);
    }

    ResultActions grant(UUID userId, String role, String token) throws Exception {
        var request = post("/internal/users/{userId}/roles", userId).contentType(APPLICATION_JSON)
                .content("{\"role\":\"%s\"}".formatted(role));
        if (token != null) {
            request.header("X-Internal-Token", token);
        }
        return mvc.perform(request);
    }

    int providerRows(UUID userId) {
        return jdbc.queryForObject("select count(*) from user_roles where user_id = ? and role = 'PROVIDER'",
                Integer.class, userId);
    }

    @Test
    void grantsProviderRoleIdempotently() throws Exception {
        Account a = register();
        grant(a.id(), "provider", TOKEN).andExpect(status().isNoContent());
        grant(a.id(), "provider", TOKEN).andExpect(status().isNoContent());
        assertThat(providerRows(a.id())).isEqualTo(1);
        mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"Secret123\"}".formatted(a.email())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.roles", hasItems("customer", "provider")));
    }

    @Test
    void missingOrWrongTokenGets401() throws Exception {
        Account a = register();
        grant(a.id(), "provider", null)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        grant(a.id(), "provider", "wrong")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        assertThat(providerRows(a.id())).isZero();
    }

    @Test
    void onlyProviderCanBeGranted() throws Exception {
        Account a = register();
        grant(a.id(), "admin", TOKEN)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ROLE_NOT_GRANTABLE"));
        assertThat(jdbc.queryForObject("select count(*) from user_roles where user_id = ? and role = 'ADMIN'",
                Integer.class, a.id())).isZero();
    }

    @Test
    void unknownUserGets404() throws Exception {
        grant(UUID.randomUUID(), "provider", TOKEN)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("USER_NOT_FOUND"));
    }

    @Test
    void encodedPathCannotSkipToken() throws Exception {
        Account a = register();
        int status = mvc.perform(post(URI.create("/%69nternal/users/" + a.id() + "/roles"))
                        .contentType(APPLICATION_JSON).content("{\"role\":\"provider\"}"))
                .andReturn().getResponse().getStatus();
        assertThat(status).isNotEqualTo(204);
        assertThat(providerRows(a.id())).isZero();
    }
}

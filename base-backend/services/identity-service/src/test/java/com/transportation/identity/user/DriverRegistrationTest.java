package com.transportation.identity.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItems;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nimbusds.jwt.SignedJWT;
import com.transportation.identity.TestcontainersConfiguration;
import com.transportation.identity.user.domain.User;
import com.transportation.identity.user.infra.UserRepository;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class DriverRegistrationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    UserRepository users;

    record Account(UUID id, String accessToken) {
    }

    Account register() throws Exception {
        String email = "d" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
        MvcResult result = mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"Secret123\",\"fullName\":\"Tài Xế\"}"
                                .formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        String body = result.getResponse().getContentAsString();
        return new Account(UUID.fromString(JsonPath.read(body, "$.user.id")), JsonPath.read(body, "$.accessToken"));
    }

    MvcResult registerAsDriver(Account account) throws Exception {
        return mvc.perform(post("/api/users/me/driver-registration")
                        .header("Authorization", "Bearer " + account.accessToken()))
                .andReturn();
    }

    @Test
    void customerBecomesDriver() throws Exception {
        Account a = register();
        MvcResult result = mvc.perform(post("/api/users/me/driver-registration")
                        .header("Authorization", "Bearer " + a.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.roles", hasItems("customer", "driver")))
                .andExpect(header().string("Set-Cookie", org.hamcrest.Matchers.containsString("tp_refresh=")))
                .andReturn();
        String token = JsonPath.read(result.getResponse().getContentAsString(), "$.accessToken");
        List<String> roles = SignedJWT.parse(token).getJWTClaimsSet().getStringListClaim("roles");
        assertThat(roles).contains("driver", "customer");
    }

    @Test
    void repeatedRegistrationIsIdempotent() throws Exception {
        Account a = register();
        assertThat(registerAsDriver(a).getResponse().getStatus()).isEqualTo(200);
        assertThat(registerAsDriver(a).getResponse().getStatus()).isEqualTo(200);
        Integer driverRows = jdbc.queryForObject(
                "select count(*) from user_roles where user_id = ? and role = 'DRIVER'", Integer.class, a.id());
        assertThat(driverRows).isEqualTo(1);
    }

    @Test
    void anonymousGets401() throws Exception {
        mvc.perform(post("/api/users/me/driver-registration"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void refreshAfterRegistrationKeepsDriverRole() throws Exception {
        Account a = register();
        Cookie cookie = registerAsDriver(a).getResponse().getCookie("tp_refresh");
        mvc.perform(post("/api/auth/refresh").cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.roles", hasItems("driver")));
    }

    @Test
    void lockedUserGets403() throws Exception {
        Account a = register();
        User user = users.findById(a.id()).orElseThrow();
        user.lock(Instant.now());
        users.save(user);
        mvc.perform(post("/api/users/me/driver-registration").header("Authorization", "Bearer " + a.accessToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"));
        Integer driverRows = jdbc.queryForObject(
                "select count(*) from user_roles where user_id = ? and role = 'DRIVER'", Integer.class, a.id());
        assertThat(driverRows).isZero();
    }
}

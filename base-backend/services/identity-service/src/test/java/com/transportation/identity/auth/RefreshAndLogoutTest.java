package com.transportation.identity.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.identity.MutableClockConfig;
import com.transportation.identity.MutableClockConfig.MutableClock;
import com.transportation.identity.TestcontainersConfiguration;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, MutableClockConfig.class})
class RefreshAndLogoutTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    MutableClock clock;

    String registerAndGetCookie() throws Exception {
        String email = "r" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
        MvcResult result = mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"Secret123\",\"fullName\":\"R\"}".formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        return cookieValue(result);
    }

    MvcResult refresh(String cookie) throws Exception {
        return mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", cookie))).andReturn();
    }

    static String cookieValue(MvcResult result) {
        Cookie cookie = result.getResponse().getCookie("tp_refresh");
        assertThat(cookie).as("tp_refresh cookie").isNotNull();
        return cookie.getValue();
    }

    @Test
    void refreshRotatesToken() throws Exception {
        String a = registerAndGetCookie();
        MvcResult result = refresh(a);
        assertThat(result.getResponse().getStatus()).isEqualTo(200);
        String b = cookieValue(result);
        assertThat(b).isNotBlank().isNotEqualTo(a);
        assertThat(result.getResponse().getContentAsString()).contains("\"accessToken\":\"ey");
    }

    @Test
    void reusingRotatedTokenRevokesAllSessions() throws Exception {
        String a = registerAndGetCookie();
        String b = cookieValue(refresh(a));
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", a)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_REFRESH_TOKEN"));
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", b)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void expiredRefreshTokenRejected() throws Exception {
        String a = registerAndGetCookie();
        clock.advance(Duration.ofDays(7).plusSeconds(1));
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", a)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_REFRESH_TOKEN"))
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));
    }

    @Test
    void missingCookieReturns401() throws Exception {
        mvc.perform(post("/api/auth/refresh"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_REFRESH_TOKEN"));
    }

    @Test
    void logoutRevokesAndClearsCookie() throws Exception {
        String a = registerAndGetCookie();
        mvc.perform(post("/api/auth/logout").cookie(new Cookie("tp_refresh", a)))
                .andExpect(status().isNoContent())
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", a)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loggedOutTokenDoesNotRevokeOtherSessions() throws Exception {
        String email = "s" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
        // two sessions of the same user: logging one out must not revoke the other
        MvcResult second = mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"Secret123\",\"fullName\":\"S\"}".formatted(email)))
                .andReturn();
        String other = cookieValue(mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"Secret123\"}".formatted(email))).andReturn());
        String first = cookieValue(second);
        mvc.perform(post("/api/auth/logout").cookie(new Cookie("tp_refresh", first))).andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", first))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", other))).andExpect(status().isOk());
    }

    @Test
    void logoutWithoutCookieIs204() throws Exception {
        mvc.perform(post("/api/auth/logout")).andExpect(status().isNoContent());
    }
}

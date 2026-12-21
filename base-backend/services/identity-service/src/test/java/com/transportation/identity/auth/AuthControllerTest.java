package com.transportation.identity.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.identity.TestcontainersConfiguration;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class AuthControllerTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository users;

    @Autowired
    PasswordEncoder passwordEncoder;

    static String uniqueEmail() {
        return "u" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
    }

    ResultActions register(String email, String password, String fullName) throws Exception {
        return mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON).content(
                "{\"email\":\"%s\",\"password\":\"%s\",\"fullName\":\"%s\"}".formatted(email, password, fullName)));
    }

    ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password)));
    }

    @Test
    void registerCreatesCustomerAndSignsIn() throws Exception {
        String email = uniqueEmail();
        register(email, "Secret123", "Nguyễn Văn A")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.roles").value(containsInAnyOrder("customer")))
                .andExpect(jsonPath("$.user.email").value(email))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresIn").value(900))
                .andExpect(header().string("Set-Cookie", containsString("tp_refresh=")))
                .andExpect(header().string("Set-Cookie", containsString("HttpOnly")))
                .andExpect(header().string("Set-Cookie", containsString("SameSite=Strict")))
                .andExpect(header().string("Set-Cookie", containsString("Path=/api/auth")))
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=604800")));

        User stored = users.findByEmail(email).orElseThrow();
        assertThat(stored.getPasswordHash()).startsWith("$2").isNotEqualTo("Secret123");
        assertThat(stored.getRoles()).containsExactly(Role.CUSTOMER);
    }

    @Test
    void registerNormalizesEmail() throws Exception {
        String email = uniqueEmail();
        register("  " + email.toUpperCase() + " ", "Secret123", "B")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.email").value(email));
    }

    @Test
    void duplicateEmailDifferentCaseReturns409() throws Exception {
        String email = uniqueEmail();
        register(email, "Secret123", "C").andExpect(status().isCreated());
        register(email.toUpperCase(), "Secret123", "C")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));
    }

    @Test
    void registerValidatesInput() throws Exception {
        register("not-an-email", "1234567", "")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("email", "password", "fullName")));
    }

    /** BCrypt only takes 72 bytes: 25 × "ậ" is 25 characters but 75 UTF-8 bytes. */
    @Test
    void registerRejectsPasswordOver72Bytes() throws Exception {
        register("multibyte@mail.com", "ậ".repeat(25), "Người Dùng")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("password")));
        register("multibyte24@mail.com", "ậ".repeat(24), "Người Dùng").andExpect(status().isCreated());
    }

    @Test
    void loginWithDifferentCaseEmailSucceeds() throws Exception {
        String email = uniqueEmail();
        register(email, "Secret123", "D").andExpect(status().isCreated());
        login(" " + email.toUpperCase(), "Secret123")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(header().string("Set-Cookie", containsString("tp_refresh=")));
    }

    @Test
    void wrongPasswordAndUnknownEmailReturnSame401() throws Exception {
        String email = uniqueEmail();
        register(email, "Secret123", "E").andExpect(status().isCreated());
        String wrongPassword = login(email, "Wrong1234")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andReturn().getResponse().getContentAsString();
        String unknownEmail = login(uniqueEmail(), "Secret123")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andReturn().getResponse().getContentAsString();
        assertThat(detailOf(wrongPassword)).isEqualTo(detailOf(unknownEmail));
    }

    @Test
    void lockedAccountCannotLogin() throws Exception {
        String email = uniqueEmail();
        User user = User.create(email, passwordEncoder.encode("Secret123"), "F", Set.of(Role.CUSTOMER), Instant.now());
        user.lock(Instant.now());
        users.saveAndFlush(user);
        login(email, "Secret123")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"));
    }

    private static String detailOf(String json) {
        int i = json.indexOf("\"detail\":\"") + 10;
        return json.substring(i, json.indexOf('"', i));
    }
}

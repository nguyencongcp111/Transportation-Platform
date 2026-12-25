package com.transportation.identity.user;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.identity.TestcontainersConfiguration;
import jakarta.servlet.http.Cookie;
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
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class MeControllerTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    record Account(String email, String accessToken, String refreshCookie) {
    }

    Account register() throws Exception {
        String email = "m" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
        MvcResult result = mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"Secret123\",\"fullName\":\"Người Dùng\"}"
                                .formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        String token = JsonPath.read(result.getResponse().getContentAsString(), "$.accessToken");
        return new Account(email, token, result.getResponse().getCookie("tp_refresh").getValue());
    }

    static String bearer(Account account) {
        return "Bearer " + account.accessToken();
    }

    static String uniquePhone() {
        return "09" + String.format("%08d", Math.abs(UUID.randomUUID().getMostSignificantBits() % 100_000_000));
    }

    @Test
    void getMeReturnsProfile() throws Exception {
        Account a = register();
        mvc.perform(get("/api/users/me").header("Authorization", bearer(a)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(a.email()))
                .andExpect(jsonPath("$.fullName").value("Người Dùng"))
                .andExpect(jsonPath("$.roles[0]").value("customer"));
    }

    @Test
    void updateProfileSetsPhoneAndName() throws Exception {
        Account a = register();
        String phone = uniquePhone();
        mvc.perform(patch("/api/users/me").header("Authorization", bearer(a)).contentType(APPLICATION_JSON)
                        .content("{\"fullName\":\"Tên Mới\",\"phone\":\"%s\"}".formatted(phone)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Tên Mới"))
                .andExpect(jsonPath("$.phone").value(phone));
    }

    @Test
    void duplicatePhoneReturns409() throws Exception {
        Account a = register();
        Account b = register();
        String phone = uniquePhone();
        mvc.perform(patch("/api/users/me").header("Authorization", bearer(a)).contentType(APPLICATION_JSON)
                .content("{\"fullName\":\"A\",\"phone\":\"%s\"}".formatted(phone))).andExpect(status().isOk());
        mvc.perform(patch("/api/users/me").header("Authorization", bearer(b)).contentType(APPLICATION_JSON)
                        .content("{\"fullName\":\"B\",\"phone\":\"%s\"}".formatted(phone)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PHONE_ALREADY_EXISTS"));
    }

    @Test
    void invalidPhoneReturns422() throws Exception {
        Account a = register();
        mvc.perform(patch("/api/users/me").header("Authorization", bearer(a)).contentType(APPLICATION_JSON)
                        .content("{\"fullName\":\"A\",\"phone\":\"12345\"}"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("phone"));
    }

    @Test
    void changePasswordRevokesOldSessions() throws Exception {
        Account a = register();
        MvcResult changed = mvc.perform(post("/api/users/me/password").header("Authorization", bearer(a))
                        .contentType(APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Secret123\",\"newPassword\":\"NewSecret456\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();
        String newCookie = changed.getResponse().getCookie("tp_refresh").getValue();

        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", a.refreshCookie())))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh", newCookie)))
                .andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"Secret123\"}".formatted(a.email())))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"NewSecret456\"}".formatted(a.email())))
                .andExpect(status().isOk());
    }

    @Test
    void wrongCurrentPasswordReturns422() throws Exception {
        Account a = register();
        mvc.perform(post("/api/users/me/password").header("Authorization", bearer(a)).contentType(APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Wrong1234\",\"newPassword\":\"NewSecret456\"}"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("INVALID_CURRENT_PASSWORD"));
    }

    @Test
    void changePasswordRejectsNewPasswordOver72Bytes() throws Exception {
        Account a = register();
        mvc.perform(post("/api/users/me/password").header("Authorization", bearer(a)).contentType(APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Secret123\",\"newPassword\":\"%s\"}".formatted("ậ".repeat(25))))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("newPassword"));
    }

    ResultActions changePassword(Account account) throws Exception {
        return mvc.perform(post("/api/users/me/password").header("Authorization", bearer(account))
                .contentType(APPLICATION_JSON)
                .content("{\"currentPassword\":\"Secret123\",\"newPassword\":\"NewSecret456\"}"));
    }

    /** Otherwise each change would hand a locked account a new access token, forever. */
    @Test
    void lockedAccountCannotChangePassword() throws Exception {
        Account a = register();
        jdbc.update("update users set status = 'LOCKED' where email = ?", a.email());
        changePassword(a).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"))
                .andExpect(jsonPath("$.accessToken").doesNotExist());

        jdbc.update("update users set status = 'ACTIVE' where email = ?", a.email());
        changePassword(a).andExpect(status().isOk()); // the old password was kept while locked
    }
}

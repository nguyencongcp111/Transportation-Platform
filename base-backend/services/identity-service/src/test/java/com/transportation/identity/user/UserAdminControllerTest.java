package com.transportation.identity.user;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class UserAdminControllerTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository users;

    @Autowired
    AccessTokenIssuer issuer;

    String tokenFor(Role role) {
        User user = users.saveAndFlush(User.create("a" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com",
                "$2a$10$hash", "Admin", Set.of(role), Instant.now()));
        return "Bearer " + issuer.issue(user).token();
    }

    @Test
    void customerGets403Problem() throws Exception {
        mvc.perform(get("/api/users").header("Authorization", tokenFor(Role.CUSTOMER)))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void adminGetsPagedUsers() throws Exception {
        mvc.perform(get("/api/users").header("Authorization", tokenFor(Role.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").isNumber())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.first").value(true));
    }

    @Test
    void pageSizeAbove100Returns422() throws Exception {
        mvc.perform(get("/api/users").param("size", "101").header("Authorization", tokenFor(Role.ADMIN)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}

package com.transportation.identity.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.identity.TestcontainersConfiguration;
import com.transportation.identity.auth.domain.AccessTokenIssuer;
import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import com.transportation.identity.user.infra.UserRepository;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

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

    @Autowired
    JdbcTemplate jdbc;

    User admin;
    String adminToken;

    @BeforeEach
    void setUp() {
        admin = user("Quản trị", null, Role.ADMIN);
        adminToken = tokenOf(admin);
    }

    static String unique() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    User user(String fullName, String phone, Role... roles) {
        return userWithEmail("a" + unique() + "@mail.com", fullName, phone, roles);
    }

    User userWithEmail(String email, String fullName, String phone, Role... roles) {
        User user = User.create(email, "$2a$10$hash", fullName, Set.of(roles), Instant.now());
        user.changePhone(phone, Instant.now());
        return users.saveAndFlush(user);
    }

    String tokenOf(User user) {
        return "Bearer " + issuer.issue(user).token();
    }

    String tokenFor(Role role) {
        return tokenOf(user("Người gọi", null, role));
    }

    ResultActions asAdmin(String method, String path, Object... vars) throws Exception {
        return mvc.perform(request(HttpMethod.valueOf(method), path, vars).header("Authorization", adminToken));
    }

    ResultActions lock(UUID id, String json) throws Exception {
        return mvc.perform(post("/api/users/{id}/lock", id).header("Authorization", adminToken)
                .contentType(APPLICATION_JSON).content(json));
    }

    ResultActions lock(UUID id) throws Exception {
        return lock(id, "{\"reason\":\"  Gian lận vé  \"}");
    }

    ResultActions search(String name, String value, String marker) throws Exception {
        return mvc.perform(get("/api/users").param("query", marker).param(name, value)
                .header("Authorization", adminToken)).andExpect(status().isOk());
    }

    void expectFound(String query, User... expected) throws Exception {
        String body = mvc.perform(get("/api/users").param("query", query).header("Authorization", adminToken))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<List<String>>read(body, "$.content[*].id"))
                .isEqualTo(Stream.of(expected).map(u -> u.getId().toString()).toList());
    }

    Set<Role> storedRoles(User user) {
        return users.findById(user.getId()).orElseThrow().getRoles();
    }

    int auditRows(User target) {
        return jdbc.queryForObject("select count(*) from user_audit_log where target_user_id = ?", Integer.class,
                target.getId());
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

    @Test
    void searchesByEmailNamePhoneRoleAndStatus() throws Exception {
        String marker = unique();
        String phone = "09" + String.format("%08d", Math.floorMod(UUID.randomUUID().hashCode(), 100_000_000));
        User first = user("Trần Ánh " + marker, phone, Role.CUSTOMER);
        User second = userWithEmail("X" + marker + "@mail.com", "Lê B", null, Role.CUSTOMER, Role.SUPPORTER);
        expectFound(marker, second, first); // newest first
        expectFound("  TRẦN ÁNH " + marker.toUpperCase() + " ", first);
        expectFound("x" + marker + "@MAIL", second);
        expectFound(phone.substring(1), first);
        expectFound(marker + "-none");
        search("role", "supporter", marker).andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].roles", Matchers.contains("customer", "supporter")))
                .andExpect(jsonPath("$.content[0].status").value("ACTIVE"))
                .andExpect(jsonPath("$.content[0].createdAt").isNotEmpty());
        search("status", "LOCKED", marker).andExpect(jsonPath("$.totalElements").value(0));
        lock(first.getId()).andExpect(status().isOk());
        search("status", "LOCKED", marker).andExpect(jsonPath("$.content[0].id").value(first.getId().toString()));
    }

    @Test
    void searchTreatsWildcardsLiterally() throws Exception {
        String marker = unique();
        User underscore = userWithEmail(marker + "a_b@mail.com", "A", null, Role.CUSTOMER);
        userWithEmail(marker + "axb@mail.com", "B", null, Role.CUSTOMER);
        User percent = user("C" + marker + " 100%\\", null, Role.CUSTOMER);
        expectFound(marker + "a_b", underscore);
        expectFound(marker + "%b");
        expectFound(marker + " 100%\\", percent);
    }

    @Test
    void searchRejectsLongQueries() throws Exception {
        mvc.perform(get("/api/users").param("query", "x".repeat(101)).header("Authorization", adminToken))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void lockSignsTheUserOut() throws Exception {
        String email = "k" + unique() + "@mail.com";
        String credentials = "{\"email\":\"%s\",\"password\":\"Secret123\"}".formatted(email);
        var registered = mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"Secret123\",\"fullName\":\"K\"}".formatted(email)))
                .andExpect(status().isCreated()).andReturn().getResponse();
        UUID id = UUID.fromString(JsonPath.read(registered.getContentAsString(), "$.user.id"));

        lock(id).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("LOCKED"));
        assertThat(jdbc.queryForList("select distinct revoked_reason from refresh_tokens where user_id = ?",
                String.class, id)).containsExactly("ACCOUNT_LOCKED");
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("tp_refresh",
                registered.getCookie("tp_refresh").getValue()))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content(credentials))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"));

        asAdmin("POST", "/api/users/{id}/unlock", id).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));
        mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk());
    }

    @Test
    void lockNeedsAReason() throws Exception {
        User target = user("Đích", null, Role.CUSTOMER);
        for (String body : List.of("{}", "{\"reason\":\"  \"}", "{\"reason\":\"%s\"}".formatted("x".repeat(501)))) {
            lock(target.getId(), body).andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.errors[0].field").value("reason"));
        }
        assertThat(users.findById(target.getId()).orElseThrow().isActive()).isTrue();
    }

    @Test
    void grantsAndRevokesInternalRoles() throws Exception {
        User target = user("Đích", null, Role.CUSTOMER);
        asAdmin("PUT", "/api/users/{id}/roles/supporter", target.getId()).andExpect(status().isOk())
                .andExpect(jsonPath("$.roles", Matchers.contains("customer", "supporter")));
        assertThat(storedRoles(target)).containsExactlyInAnyOrder(Role.CUSTOMER, Role.SUPPORTER);
        asAdmin("DELETE", "/api/users/{id}/roles/supporter", target.getId()).andExpect(status().isOk())
                .andExpect(jsonPath("$.roles", Matchers.contains("customer")));
        assertThat(storedRoles(target)).containsExactly(Role.CUSTOMER);
    }

    /** provider and driver come only from their approval flows. */
    @ParameterizedTest
    @ValueSource(strings = {"provider", "driver", "customer", "abc"})
    void otherRolesAreNotGrantable(String role) throws Exception {
        User target = user("Đích", null, Role.PROVIDER);
        for (String method : List.of("PUT", "DELETE")) {
            asAdmin(method, "/api/users/{id}/roles/{role}", target.getId(), role)
                    .andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.code").value("ROLE_NOT_GRANTABLE"));
        }
        assertThat(storedRoles(target)).containsExactly(Role.PROVIDER);
    }

    @Test
    void revokingTheOnlyRoleLeavesCustomer() throws Exception {
        User target = user("Đích", null, Role.SUPPORTER);
        asAdmin("DELETE", "/api/users/{id}/roles/supporter", target.getId()).andExpect(status().isOk())
                .andExpect(jsonPath("$.roles", Matchers.contains("customer")));
        assertThat(storedRoles(target)).containsExactly(Role.CUSTOMER);
    }

    @Test
    void cannotChangeOwnAccount() throws Exception {
        lock(admin.getId()).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CANNOT_CHANGE_OWN_ACCOUNT"));
        asAdmin("DELETE", "/api/users/{id}/roles/admin", admin.getId()).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CANNOT_CHANGE_OWN_ACCOUNT"));
        assertThat(storedRoles(admin)).containsExactly(Role.ADMIN);
        assertThat(auditRows(admin)).isZero();
    }

    @Test
    void demotedAdminIsRefusedWithAStillValidToken() throws Exception {
        User target = user("Đích", null, Role.CUSTOMER);
        jdbc.update("update user_roles set role = 'CUSTOMER' where user_id = ?", admin.getId());
        lock(target.getId()).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
        asAdmin("PUT", "/api/users/{id}/roles/admin", target.getId()).andExpect(status().isForbidden());
        assertThat(users.findById(target.getId()).orElseThrow().isActive()).isTrue();
        assertThat(storedRoles(target)).containsExactly(Role.CUSTOMER);
        assertThat(auditRows(target)).isZero();
    }

    @Test
    void everyChangeIsLoggedOnce() throws Exception {
        User target = user("Đích", null, Role.CUSTOMER);
        lock(target.getId());
        lock(target.getId()).andExpect(status().isOk());
        asAdmin("POST", "/api/users/{id}/unlock", target.getId());
        asAdmin("PUT", "/api/users/{id}/roles/supporter", target.getId());
        asAdmin("PUT", "/api/users/{id}/roles/supporter", target.getId()).andExpect(status().isOk());
        asAdmin("DELETE", "/api/users/{id}/roles/admin", target.getId()).andExpect(status().isOk());
        asAdmin("GET", "/api/users/{id}/audit-log", target.getId()).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[*].action", Matchers.contains("GRANT_ROLE", "UNLOCK", "LOCK")))
                .andExpect(jsonPath("$.content[0].role").value("supporter"))
                .andExpect(jsonPath("$.content[2].reason").value("Gian lận vé"))
                .andExpect(jsonPath("$.content[2].actorId").value(admin.getId().toString()))
                .andExpect(jsonPath("$.content[2].actorEmail").value(admin.getEmail()))
                .andExpect(jsonPath("$.content[2].occurredAt").isNotEmpty());
    }

    @ParameterizedTest
    @CsvSource({"GET,/api/users/{id}", "POST,/api/users/{id}/lock", "POST,/api/users/{id}/unlock",
            "PUT,/api/users/{id}/roles/supporter", "DELETE,/api/users/{id}/roles/supporter",
            "GET,/api/users/{id}/audit-log"})
    void onlyAdminsMayUseTheseEndpoints(String method, String path) throws Exception {
        UUID target = user("Đích", null, Role.CUSTOMER).getId();
        for (Role role : List.of(Role.CUSTOMER, Role.SUPPORTER, Role.PROVIDER, Role.DRIVER)) {
            mvc.perform(request(HttpMethod.valueOf(method), path, target).header("Authorization", tokenFor(role))
                            .contentType(APPLICATION_JSON).content("{\"reason\":\"x\"}"))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(request(HttpMethod.valueOf(method), path, target)).andExpect(status().isUnauthorized());
    }

    @Test
    void unknownUserIs404() throws Exception {
        UUID unknown = UUID.randomUUID();
        lock(unknown).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("USER_NOT_FOUND"));
        for (String[] call : new String[][] {{"GET", ""}, {"POST", "/unlock"}, {"PUT", "/roles/admin"},
                {"DELETE", "/roles/admin"}, {"GET", "/audit-log"}}) {
            asAdmin(call[0], "/api/users/{id}" + call[1], unknown).andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value("USER_NOT_FOUND"));
        }
    }
}

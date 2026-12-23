package com.transportation.identity.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.transportation.identity.TestcontainersConfiguration;
import com.transportation.identity.auth.domain.AccessTokenIssuer;
import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import com.transportation.identity.user.domain.UserStatus;
import com.transportation.identity.user.infra.UserRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

/** Real transactions on several threads, so nothing rolls back by itself: each test removes its users. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class UserAdminConcurrencyTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository users;

    @Autowired
    AccessTokenIssuer issuer;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    TransactionTemplate transactions;

    final ExecutorService pool = Executors.newFixedThreadPool(2);
    final List<UUID> created = new ArrayList<>();

    @AfterEach
    void cleanUp() {
        pool.shutdownNow();
        for (UUID id : created) {
            jdbc.update("delete from user_audit_log where actor_id = ? or target_user_id = ?", id, id);
        }
        users.deleteAllById(created);
    }

    User user(Role role) {
        User user = users.saveAndFlush(User.create("c" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com",
                "$2a$10$hash", "Tên cũ", Set.of(role), Instant.now()));
        created.add(user.getId());
        return user;
    }

    int lock(User actor, User target) throws Exception {
        return mvc.perform(post("/api/users/{id}/lock", target.getId())
                .header("Authorization", "Bearer " + issuer.issue(actor).token())
                .contentType(APPLICATION_JSON).content("{\"reason\":\"Thử\"}")).andReturn().getResponse().getStatus();
    }

    UserStatus statusOf(User user) {
        return users.findById(user.getId()).orElseThrow().getStatus();
    }

    /** Repeated: without the row locks a single round can still pass by luck. */
    @RepeatedTest(10)
    void twoAdminsLockingEachOtherLeaveOneActive() throws Exception {
        User a = user(Role.ADMIN);
        User b = user(Role.ADMIN);
        CountDownLatch start = new CountDownLatch(1);
        Future<Integer> first = pool.submit(() -> {
            start.await();
            return lock(a, b);
        });
        Future<Integer> second = pool.submit(() -> {
            start.await();
            return lock(b, a);
        });
        start.countDown();
        assertThat(List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS)))
                .containsExactlyInAnyOrder(200, 403);
        assertThat(List.of(statusOf(a), statusOf(b))).containsExactlyInAnyOrder(UserStatus.ACTIVE, UserStatus.LOCKED);
    }

    @Test
    void profileUpdateDoesNotUndoALock() {
        User admin = user(Role.ADMIN);
        User target = user(Role.CUSTOMER);
        transactions.executeWithoutResult(tx -> {
            User loaded = users.findById(target.getId()).orElseThrow();
            // On another thread, hence in its own transaction, which commits first.
            assertThat(pool.submit(() -> lock(admin, target))).succeedsWithin(20, TimeUnit.SECONDS).isEqualTo(200);
            loaded.changeProfile("Tên mới", null, Instant.now());
        });
        User stored = users.findById(target.getId()).orElseThrow();
        assertThat(stored.getStatus()).isEqualTo(UserStatus.LOCKED);
        assertThat(stored.getFullName()).isEqualTo("Tên mới");
    }
}

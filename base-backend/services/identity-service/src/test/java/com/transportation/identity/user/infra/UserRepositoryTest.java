package com.transportation.identity.user.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.transportation.identity.TestcontainersConfiguration;
import com.transportation.identity.auth.domain.RefreshToken;
import com.transportation.identity.auth.domain.RevocationReason;
import com.transportation.identity.auth.infra.RefreshTokenRepository;
import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@Transactional
class UserRepositoryTest {

    static final Instant NOW = Instant.parse("2026-12-16T03:00:00Z");

    @Autowired
    UserRepository users;

    @Autowired
    RefreshTokenRepository refreshTokens;

    User newUser(String email, String phone, Set<Role> roles) {
        User user = User.create(email, "$2a$10$hash", "Nguyễn Văn A", roles, NOW);
        user.changePhone(phone, NOW);
        return user;
    }

    @Test
    void savesUserWithRoles() {
        User saved = users.saveAndFlush(newUser("a@mail.com", null, Set.of(Role.CUSTOMER, Role.PROVIDER)));
        User loaded = users.findById(saved.getId()).orElseThrow();
        assertThat(loaded.getRoles()).containsExactlyInAnyOrder(Role.CUSTOMER, Role.PROVIDER);
        assertThat(users.findByEmail("a@mail.com")).isPresent();
    }

    @Test
    void normalizeEmailTrimsAndLowercases() {
        assertThat(User.normalizeEmail("  An@Mail.COM ")).isEqualTo("an@mail.com");
    }

    @Test
    void createStoresNormalizedEmail() {
        assertThat(newUser("  An@Mail.COM ", null, Set.of(Role.CUSTOMER)).getEmail()).isEqualTo("an@mail.com");
    }

    @Test
    void duplicateEmailIsRejected() {
        users.saveAndFlush(newUser("dup@mail.com", null, Set.of(Role.CUSTOMER)));
        assertThatThrownBy(() -> users.saveAndFlush(newUser("dup@mail.com", null, Set.of(Role.CUSTOMER))))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void phoneIsUniqueOnlyWhenPresent() {
        users.saveAndFlush(newUser("p1@mail.com", null, Set.of(Role.CUSTOMER)));
        users.saveAndFlush(newUser("p2@mail.com", null, Set.of(Role.CUSTOMER)));
        users.saveAndFlush(newUser("p3@mail.com", "0900000001", Set.of(Role.CUSTOMER)));
        assertThatThrownBy(() -> users.saveAndFlush(newUser("p4@mail.com", "0900000001", Set.of(Role.CUSTOMER))))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void revokeOnlyAffectsActiveToken() {
        User user = users.saveAndFlush(newUser("t@mail.com", null, Set.of(Role.CUSTOMER)));
        RefreshToken token = refreshTokens.saveAndFlush(
                RefreshToken.create(user.getId(), "a".repeat(64), NOW.plusSeconds(3600), NOW));
        assertThat(refreshTokens.revoke(token.getId(), NOW, RevocationReason.LOGOUT)).isEqualTo(1);
        assertThat(refreshTokens.revoke(token.getId(), NOW, RevocationReason.LOGOUT)).isZero();
    }

    @Test
    void roleClaimValueIsLowercase() {
        assertThat(Role.SUPPORTER.claimValue()).isEqualTo("supporter");
        assertThat(Role.fromClaim("provider")).isEqualTo(Role.PROVIDER);
    }

    @Test
    void unknownIdIsEmpty() {
        assertThat(users.findById(UUID.randomUUID())).isEmpty();
    }
}

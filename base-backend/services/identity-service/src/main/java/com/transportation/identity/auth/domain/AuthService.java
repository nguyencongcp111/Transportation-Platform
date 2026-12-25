package com.transportation.identity.auth.domain;

import com.transportation.identity.auth.AuthErrorCodes;
import com.transportation.identity.common.error.ApiException;
import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import com.transportation.identity.user.infra.UserRepository;
import java.time.Clock;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    /** Signed-in result: the user, a new access token and a new raw refresh token. */
    public record Session(User user, IssuedAccessToken accessToken, String refreshToken) {
    }

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AccessTokenIssuer accessTokens;
    private final RefreshTokenService refreshTokens;
    private final Clock clock;
    /** Hash compared when the email is unknown, so both failures take about the same time. */
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, AccessTokenIssuer accessTokens,
            RefreshTokenService refreshTokens, Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.accessTokens = accessTokens;
        this.refreshTokens = refreshTokens;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode("dummy-password-for-timing");
    }

    @Transactional
    public Session register(String email, String password, String fullName) {
        String normalized = User.normalizeEmail(email);
        if (users.existsByEmail(normalized)) {
            throw emailTaken();
        }
        User user = User.create(normalized, passwordEncoder.encode(password), fullName, Set.of(Role.CUSTOMER),
                clock.instant());
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException concurrentRegistration) {
            throw emailTaken();
        }
        return signIn(user);
    }

    @Transactional
    public Session login(String email, String password) {
        User user = users.findByEmail(User.normalizeEmail(email)).orElse(null);
        if (user == null) {
            passwordEncoder.matches(password, dummyHash);
            throw invalidCredentials();
        }
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw invalidCredentials();
        }
        requireActive(user);
        return signIn(user);
    }

    /** Rotates the refresh token and issues a new access token. */
    @Transactional(noRollbackFor = ApiException.class)
    public Session refresh(String rawRefreshToken) {
        var userId = refreshTokens.consume(rawRefreshToken);
        User user = users.findById(userId).orElseThrow(RefreshTokenService::invalid);
        if (!user.isActive()) {
            refreshTokens.revokeAll(userId, RevocationReason.ACCOUNT_LOCKED);
            throw RefreshTokenService.invalid();
        }
        return signIn(user);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokens.revoke(rawRefreshToken);
    }

    /**
     * Changes the password, revokes every refresh token and signs this device in again. A locked account is refused:
     * its access token may still be valid, and signing in again would hand it a new one.
     */
    @Transactional
    public Session changePassword(java.util.UUID userId, String currentPassword, String newPassword) {
        User user = users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                "UNAUTHORIZED", "Authentication is required."));
        requireActive(user);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, AuthErrorCodes.INVALID_CURRENT_PASSWORD,
                    "The current password is incorrect.");
        }
        user.changePasswordHash(passwordEncoder.encode(newPassword), clock.instant());
        users.save(user);
        refreshTokens.revokeAll(userId, RevocationReason.PASSWORD_CHANGED);
        return signIn(user);
    }

    /**
     * Grants the driver role to the signed-in user (ADR-003 §5.1) and signs this device in again, so the new
     * access token already carries the role. Repeating it changes nothing. Approval to drive is ride-service's.
     */
    @Transactional
    public Session registerAsDriver(java.util.UUID userId) {
        User user = users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                "UNAUTHORIZED", "Authentication is required."));
        requireActive(user);
        if (user.grantRole(Role.DRIVER, clock.instant())) {
            users.save(user);
        }
        return signIn(user);
    }

    Session signIn(User user) {
        return new Session(user, accessTokens.issue(user), refreshTokens.issue(user.getId()));
    }

    private static void requireActive(User user) {
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, AuthErrorCodes.ACCOUNT_LOCKED, "The account is locked.");
        }
    }

    private static ApiException emailTaken() {
        return new ApiException(HttpStatus.CONFLICT, AuthErrorCodes.EMAIL_ALREADY_EXISTS,
                "The email address is already registered.");
    }

    private static ApiException invalidCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, AuthErrorCodes.INVALID_CREDENTIALS,
                "Email or password is incorrect.");
    }
}

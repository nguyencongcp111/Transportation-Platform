package com.transportation.identity.auth.domain;

import com.transportation.identity.auth.AuthErrorCodes;
import com.transportation.identity.auth.infra.RefreshTokenRepository;
import com.transportation.identity.common.error.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Opaque refresh tokens: 256 random bits, only their SHA-256 hash is stored. */
@Service
public class RefreshTokenService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final RefreshTokenRepository repository;
    private final Clock clock;
    private final Duration ttl;

    public RefreshTokenService(RefreshTokenRepository repository, Clock clock,
            @Value("${identity.auth.refresh-token-ttl:7d}") Duration ttl) {
        this.repository = repository;
        this.clock = clock;
        this.ttl = ttl;
    }

    @Transactional
    public String issue(UUID userId) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant now = clock.instant();
        repository.save(RefreshToken.create(userId, hash(raw), now.plus(ttl), now));
        return raw;
    }

    /**
     * Consumes a refresh token and returns its owner. A token that was already used (rotated or
     * revoked) means it may have been stolen: every refresh token of that user is revoked.
     * Runs without rollback on {@link ApiException} so that revocations are kept.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public UUID consume(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw invalid();
        }
        Instant now = clock.instant();
        RefreshToken token = repository.findByTokenHash(hash(rawToken)).orElseThrow(RefreshTokenService::invalid);
        if (token.getRevokedAt() != null) {
            if (token.getRevokedReason() == RevocationReason.ROTATED) {
                // A token that was already exchanged is presented again: it may have been stolen.
                repository.revokeAllForUser(token.getUserId(), now, RevocationReason.REUSE_DETECTED);
            }
            throw invalid();
        }
        if (!now.isBefore(token.getExpiresAt())) {
            throw invalid();
        }
        if (repository.revoke(token.getId(), now, RevocationReason.ROTATED) == 0) {
            // Revoked concurrently by another request with the same token: treat as reuse.
            repository.revokeAllForUser(token.getUserId(), now, RevocationReason.REUSE_DETECTED);
            throw invalid();
        }
        return token.getUserId();
    }

    /** Revokes the token if it exists and is active. Unknown tokens are ignored. */
    @Transactional
    public void revoke(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        repository.findByTokenHash(hash(rawToken))
                .ifPresent(t -> repository.revoke(t.getId(), clock.instant(), RevocationReason.LOGOUT));
    }

    @Transactional
    public void revokeAll(UUID userId, RevocationReason reason) {
        repository.revokeAllForUser(userId, clock.instant(), reason);
    }

    static ApiException invalid() {
        return new ApiException(HttpStatus.UNAUTHORIZED, AuthErrorCodes.INVALID_REFRESH_TOKEN,
                "The refresh token is missing, expired or revoked.");
    }

    static String hash(String raw) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}

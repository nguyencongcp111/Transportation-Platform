package com.transportation.identity.auth.infra;

import com.transportation.identity.auth.domain.RefreshToken;
import com.transportation.identity.auth.domain.RevocationReason;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    /** Revokes the token only if it is still active; returns 0 when it was already revoked. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update RefreshToken t set t.revokedAt = :at, t.revokedReason = :reason where t.id = :id and t.revokedAt is null")
    int revoke(@Param("id") UUID id, @Param("at") Instant at, @Param("reason") RevocationReason reason);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update RefreshToken t set t.revokedAt = :at, t.revokedReason = :reason where t.userId = :userId and t.revokedAt is null")
    int revokeAllForUser(@Param("userId") UUID userId, @Param("at") Instant at, @Param("reason") RevocationReason reason);
}

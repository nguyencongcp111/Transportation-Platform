package com.transportation.transport.support;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.transportation.transport.FixedClockConfig;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

/**
 * Access tokens shaped like identity-service tokens, signed with {@link TestJwtConfig}'s key. They are issued at
 * {@link FixedClockConfig#NOW}, so tests that send them must also import FixedClockConfig.
 */
public final class TestTokens {

    public static final String ISSUER = "transportation-platform-identity";

    private static final NimbusJwtEncoder ENCODER = new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(TestJwtConfig.KEY)));

    /** Same lifetime as identity-service access tokens. */
    private static final Duration LIFETIME = Duration.ofMinutes(15);

    private TestTokens() {
    }

    public static String issue(UUID userId, String... roles) {
        return issue(userId, FixedClockConfig.NOW.plus(LIFETIME), ISSUER, roles);
    }

    public static String issue(UUID userId, Instant expiresAt, String issuer, String... roles) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject(userId.toString())
                .issuedAt(expiresAt.minus(LIFETIME))
                .expiresAt(expiresAt)
                .claim("roles", List.of(roles))
                .build();
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256).keyId(TestJwtConfig.KEY.getKeyID()).build();
        return ENCODER.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public static String bearer(UUID userId, String... roles) {
        return "Bearer " + issue(userId, roles);
    }
}

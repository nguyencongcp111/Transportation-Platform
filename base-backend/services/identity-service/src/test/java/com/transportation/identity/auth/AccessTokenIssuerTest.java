package com.transportation.identity.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.identity.FixedClockConfig;
import com.transportation.identity.TestcontainersConfiguration;
import com.transportation.identity.auth.domain.AccessTokenIssuer;
import com.transportation.identity.auth.domain.IssuedAccessToken;
import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class AccessTokenIssuerTest {

    @Autowired
    AccessTokenIssuer issuer;

    @Autowired
    JwtDecoder decoder;

    @Test
    void tokenCarriesSubjectRolesAndExpiry() {
        User user = User.create("a@mail.com", "$2a$10$hash", "A", Set.of(Role.PROVIDER, Role.CUSTOMER),
                FixedClockConfig.NOW);

        IssuedAccessToken issued = issuer.issue(user);
        Jwt jwt = decoder.decode(issued.token());

        assertThat(jwt.getSubject()).isEqualTo(user.getId().toString());
        assertThat(jwt.getClaimAsStringList("roles")).containsExactly("customer", "provider");
        assertThat(jwt.getExpiresAt()).isEqualTo(Instant.parse("2026-12-16T03:15:00Z"));
        assertThat(jwt.getIssuedAt()).isEqualTo(FixedClockConfig.NOW);
        assertThat(jwt.getClaimAsString("iss")).isEqualTo("transportation-platform-identity");
        assertThat(jwt.getHeaders()).containsEntry("alg", "RS256").containsKey("kid");
        assertThat(issued.expiresAt()).isEqualTo(Instant.parse("2026-12-16T03:15:00Z"));
    }
}

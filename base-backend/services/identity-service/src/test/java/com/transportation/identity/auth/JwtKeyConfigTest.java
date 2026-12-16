package com.transportation.identity.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nimbusds.jose.jwk.RSAKey;
import com.transportation.identity.auth.infra.JwtKeyConfig;
import com.transportation.identity.auth.infra.JwtProperties;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class JwtKeyConfigTest {

    final JwtProperties noKey = new JwtProperties("iss", Duration.ofMinutes(15), "kid-1", "");

    @Test
    void generatesKeyWhenLocalIsTheDefaultProfile() throws Exception {
        MockEnvironment environment = new MockEnvironment();
        environment.setDefaultProfiles("local"); // running by hand: spring.profiles.default=local
        RSAKey key = new JwtKeyConfig().rsaKey(noKey, environment);
        assertThat(key.isPrivate()).isTrue();
        assertThat(key.getKeyID()).isEqualTo("kid-1");
    }

    @Test
    void generatesKeyInTestProfile() throws Exception {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("test");
        assertThat(new JwtKeyConfig().rsaKey(noKey, environment).isPrivate()).isTrue();
    }

    @Test
    void refusesToStartWithoutKeyInOtherProfiles() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        assertThatThrownBy(() -> new JwtKeyConfig().rsaKey(noKey, environment))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("IDENTITY_JWT_PRIVATE_KEY");
    }
}

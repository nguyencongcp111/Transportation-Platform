package com.transportation.identity.auth.infra;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param privateKey RSA private key, PEM PKCS#8 ("-----BEGIN PRIVATE KEY-----"); empty means "generate"
 *                   (allowed only in the local and test profiles)
 */
@ConfigurationProperties("identity.jwt")
public record JwtProperties(String issuer, Duration accessTokenTtl, String keyId, String privateKey) {
}

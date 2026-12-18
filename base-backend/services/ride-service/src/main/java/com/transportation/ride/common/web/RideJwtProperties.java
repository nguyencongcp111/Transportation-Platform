package com.transportation.ride.common.web;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Where to find identity-service's public keys and which issuer its tokens carry. */
@ConfigurationProperties(prefix = "ride.security.jwt")
public record RideJwtProperties(String jwkSetUri, String issuer) {
}

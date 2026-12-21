package com.transportation.transport.common.web;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Where to find identity-service's public keys and which issuer its tokens carry. */
@ConfigurationProperties(prefix = "transport.security.jwt")
public record TransportJwtProperties(String jwkSetUri, String issuer) {
}

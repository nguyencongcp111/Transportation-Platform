package com.transportation.booking.common.web;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Where to find identity-service's public keys and which issuer its tokens carry. */
@ConfigurationProperties(prefix = "booking.security.jwt")
public record BookingJwtProperties(String jwkSetUri, String issuer) {
}

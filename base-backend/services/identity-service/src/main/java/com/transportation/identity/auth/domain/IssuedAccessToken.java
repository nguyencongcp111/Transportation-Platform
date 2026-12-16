package com.transportation.identity.auth.domain;

import java.time.Instant;

public record IssuedAccessToken(String token, Instant expiresAt) {
}

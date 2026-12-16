package com.transportation.identity.auth.api;

import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** The refresh token cookie: HttpOnly, SameSite=Strict, only sent to /api/auth. */
@Component
public class RefreshCookies {

    public static final String NAME = "tp_refresh";

    private final boolean secure;
    private final Duration maxAge;

    public RefreshCookies(@Value("${identity.auth.refresh-cookie-secure:true}") boolean secure,
            @Value("${identity.auth.refresh-token-ttl:7d}") Duration maxAge) {
        this.secure = secure;
        this.maxAge = maxAge;
    }

    public void set(HttpServletResponse response, String rawToken) {
        response.addHeader(HttpHeaders.SET_COOKIE, cookie(rawToken, maxAge).toString());
    }

    public void clear(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString());
    }

    private ResponseCookie cookie(String value, Duration age) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Strict")
                .path("/api/auth")
                .maxAge(age)
                .build();
    }
}

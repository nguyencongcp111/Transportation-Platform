package com.transportation.identity.common.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.web.util.UrlPathHelper;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Authenticates service-to-service calls to /internal/**: the caller must send the shared secret in
 * X-Internal-Token (ADR-002 §18). Compared in constant time.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10) // after RequestIdFilter, so errors carry the request id
public class InternalTokenFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Internal-Token";

    private final byte[] expected;

    public InternalTokenFilter(@Value("${identity.internal.transport-token:}") String token) {
        if (token == null || token.isBlank()) {
            throw new IllegalStateException("IDENTITY_INTERNAL_TOKEN must be set for identity-service internal APIs");
        }
        this.expected = token.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        // Decoded path without ";" parameters and with "//" collapsed, as Spring MVC sees it when it picks the
        // handler: the raw URI would let "/%69nternal/..." or "/internal;x=1/..." skip the token check.
        String path = UrlPathHelper.defaultInstance.getPathWithinApplication(request);
        return !path.startsWith("/internal/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String provided = request.getHeader(HEADER);
        if (provided != null && MessageDigest.isEqual(expected, provided.getBytes(StandardCharsets.UTF_8))) {
            chain.doFilter(request, response);
            return;
        }
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        String requestId = MDC.get(RequestIdFilter.MDC_KEY);
        response.getWriter().write("{\"type\":\"about:blank\",\"title\":\"Unauthorized\",\"status\":401,"
                + "\"detail\":\"A valid internal token is required.\",\"code\":\"UNAUTHORIZED\",\"requestId\":"
                + (requestId == null ? "null" : "\"" + requestId + "\"") + "}");
    }
}

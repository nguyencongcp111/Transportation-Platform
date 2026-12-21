package com.transportation.ride.support;

import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Test-only endpoints that exercise the security configuration. */
@RestController
public class SecuredProbeController {

    @GetMapping("/test/secured")
    Map<String, String> secured(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("userId", jwt.getSubject());
    }

    @GetMapping("/test/secured/admin")
    @PreAuthorize("hasRole('ADMIN')")
    Map<String, String> adminOnly() {
        return Map.of("ok", "true");
    }
}

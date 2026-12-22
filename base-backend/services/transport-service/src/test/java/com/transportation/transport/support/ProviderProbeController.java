package com.transportation.transport.support;

import com.transportation.transport.provideraccess.ProviderAccess;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Test-only endpoint that resolves the caller's provider the way the management APIs do. */
@RestController
@PreAuthorize("hasRole('PROVIDER')")
public class ProviderProbeController {

    private final ProviderAccess access;

    public ProviderProbeController(ProviderAccess access) {
        this.access = access;
    }

    @GetMapping("/test/provider-probe")
    Map<String, Object> probe(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("providerId", access.require(jwt).providerId());
    }
}

package com.transportation.transport.provider.api;

import com.transportation.transport.provider.infra.ProviderOverviewQueries;
import com.transportation.transport.provideraccess.ProviderAccess;
import java.time.Clock;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/providers/me/overview")
@PreAuthorize("hasRole('PROVIDER')")
public class ProviderOverviewController {

    private final ProviderOverviewQueries queries;
    private final ProviderAccess access;
    private final Clock clock;

    public ProviderOverviewController(ProviderOverviewQueries queries, ProviderAccess access, Clock clock) {
        this.queries = queries;
        this.access = access;
        this.clock = clock;
    }

    @GetMapping
    ProviderOverviewResponse overview(@AuthenticationPrincipal Jwt jwt) {
        return queries.overview(access.require(jwt).providerId(), clock.instant());
    }
}

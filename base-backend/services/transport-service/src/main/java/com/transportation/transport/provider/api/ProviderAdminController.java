package com.transportation.transport.provider.api;

import com.transportation.transport.common.api.PageResponse;
import com.transportation.transport.provider.domain.ProviderReviewService;
import com.transportation.transport.provider.domain.ProviderStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Administrator review of provider applications (task 15). */
@RestController
@RequestMapping("/api/providers")
@PreAuthorize("hasRole('ADMIN')")
public class ProviderAdminController {

    private final ProviderReviewService reviews;

    public ProviderAdminController(ProviderReviewService reviews) {
        this.reviews = reviews;
    }

    @GetMapping
    PageResponse<AdminProviderSummary> list(@RequestParam(required = false) ProviderStatus status,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return PageResponse.from(reviews.list(status, page, size), AdminProviderSummary::from);
    }

    @GetMapping("/{providerId}")
    ProviderApplicationResponse get(@PathVariable UUID providerId) {
        return ProviderApplicationResponse.from(reviews.get(providerId));
    }

    @PostMapping("/{providerId}/approve")
    ProviderApplicationResponse approve(@PathVariable UUID providerId,
            @Valid @RequestBody ApproveProviderRequest request, @AuthenticationPrincipal Jwt jwt) {
        return ProviderApplicationResponse.from(reviews.approve(providerId, request.expectedVersion(),
                UUID.fromString(jwt.getSubject())));
    }

    @PostMapping("/{providerId}/reject")
    ProviderApplicationResponse reject(@PathVariable UUID providerId, @Valid @RequestBody RejectProviderRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ProviderApplicationResponse.from(reviews.reject(providerId, request.expectedVersion(),
                UUID.fromString(jwt.getSubject()), request.reason()));
    }
}

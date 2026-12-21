package com.transportation.transport.provider.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.provider.ProviderErrorCodes;
import com.transportation.transport.provider.infra.IdentityRoleClient;
import com.transportation.transport.provider.infra.ProviderRepository;
import com.transportation.transport.provider.infra.ProviderStaffQueries;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Administrator review of provider applications (task 15, design §12.4, plan P4–P5). */
@Service
public class ProviderReviewService {

    private final ProviderRepository providers;
    private final ProviderStaffQueries staff;
    private final IdentityRoleClient identity;
    private final Clock clock;

    public ProviderReviewService(ProviderRepository providers, ProviderStaffQueries staff, IdentityRoleClient identity,
            Clock clock) {
        this.providers = providers;
        this.staff = staff;
        this.identity = identity;
        this.clock = clock;
    }

    /** Oldest submission first (providers without an application last); {@code status} null means every status. */
    @Transactional(readOnly = true)
    public Page<Provider> list(ProviderStatus status, int page, int size) {
        PageRequest request = PageRequest.of(page, size,
                Sort.by(Sort.Order.asc("submittedAt").nullsLast(), Sort.Order.asc("name"), Sort.Order.asc("id")));
        return status == null ? providers.findAll(request) : providers.findAllByStatus(status, request);
    }

    @Transactional(readOnly = true)
    public Provider get(UUID providerId) {
        return providers.findById(providerId).orElseThrow(ProviderReviewService::notFound);
    }

    /**
     * Approves the version the administrator reviewed. In one transaction: the applicant becomes MANAGER, the
     * provider gets the default cancellation policy, and identity grants the provider role. If identity cannot be
     * reached everything rolls back and the application stays PENDING (plan P5).
     */
    @Transactional
    public Provider approve(UUID providerId, long expectedVersion, UUID adminId) {
        Instant now = clock.instant();
        Provider provider = review(providerId, expectedVersion, ProviderStatus.APPROVED, null, adminId, now);
        if (provider.getApplicantUserId() != null) {
            staff.addManager(providerId, provider.getApplicantUserId());
        }
        staff.ensureDefaultCancellationPolicy(providerId, now);
        if (provider.getApplicantUserId() != null) {
            // Last, after the conditional update won: a losing concurrent review never grants the role.
            identity.grantProvider(provider.getApplicantUserId());
        }
        return provider;
    }

    @Transactional
    public Provider reject(UUID providerId, long expectedVersion, UUID adminId, String reason) {
        return review(providerId, expectedVersion, ProviderStatus.REJECTED, reason.trim(), adminId, clock.instant());
    }

    private Provider review(UUID providerId, long expectedVersion, ProviderStatus to, String reason, UUID adminId,
            Instant now) {
        if (!providers.existsById(providerId)) {
            throw notFound();
        }
        if (providers.changeStatus(providerId, expectedVersion, to, reason, now, adminId) == 0) {
            Provider current = get(providerId);
            if (current.getStatus() == ProviderStatus.PENDING) {
                throw new ApiException(HttpStatus.CONFLICT, ProviderErrorCodes.PROVIDER_APPLICATION_CHANGED,
                        "The provider changed the application after it was opened; review it again.");
            }
            throw new ApiException(HttpStatus.CONFLICT, ProviderErrorCodes.PROVIDER_NOT_PENDING,
                    "The application is not waiting for review.");
        }
        return get(providerId);
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, ProviderErrorCodes.PROVIDER_NOT_FOUND, "Provider not found.");
    }
}

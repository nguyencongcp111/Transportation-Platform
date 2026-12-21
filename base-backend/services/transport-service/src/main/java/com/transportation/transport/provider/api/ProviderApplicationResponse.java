package com.transportation.transport.provider.api;

import com.transportation.transport.provider.domain.Provider;
import com.transportation.transport.provider.domain.ProviderStatus;
import java.time.Instant;
import java.util.UUID;

/** {@code version} is what an administrator names when approving or rejecting. */
public record ProviderApplicationResponse(UUID providerId, String name, String taxCode, String address, String phone,
        String email, ProviderStatus status, String rejectionReason, Instant submittedAt, Instant reviewedAt,
        long version) {

    public static ProviderApplicationResponse from(Provider p) {
        return new ProviderApplicationResponse(p.getId(), p.getName(), p.getTaxCode(), p.getAddress(), p.getPhone(),
                p.getEmail(), p.getStatus(), p.getRejectionReason(), p.getSubmittedAt(), p.getReviewedAt(),
                p.getVersion());
    }
}

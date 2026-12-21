package com.transportation.transport.provider.api;

import com.transportation.transport.provider.domain.Provider;
import com.transportation.transport.provider.domain.ProviderStatus;
import java.time.Instant;
import java.util.UUID;

public record AdminProviderSummary(UUID providerId, String name, String taxCode, String phone, ProviderStatus status,
        Instant submittedAt) {

    static AdminProviderSummary from(Provider p) {
        return new AdminProviderSummary(p.getId(), p.getName(), p.getTaxCode(), p.getPhone(), p.getStatus(),
                p.getSubmittedAt());
    }
}

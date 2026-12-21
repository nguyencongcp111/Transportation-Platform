package com.transportation.transport.provider.domain;

/** Only an APPROVED provider can open trips for sale (design §6.1). */
public enum ProviderStatus {
    PENDING, APPROVED, REJECTED, SUSPENDED
}

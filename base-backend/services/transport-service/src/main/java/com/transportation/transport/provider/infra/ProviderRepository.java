package com.transportation.transport.provider.infra;

import com.transportation.transport.provider.domain.Provider;
import com.transportation.transport.provider.domain.ProviderStatus;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ProviderRepository extends JpaRepository<Provider, UUID> {

    Optional<Provider> findByApplicantUserId(UUID applicantUserId);

    /** Tax codes held by providers that are not REJECTED (a rejected application releases its tax code). */
    boolean existsByTaxCodeAndStatusNot(String taxCode, ProviderStatus status);

    boolean existsByTaxCodeAndStatusNotAndIdNot(String taxCode, ProviderStatus status, UUID id);

    Page<Provider> findAllByStatus(ProviderStatus status, Pageable pageable);

    /**
     * Moves a PENDING application to {@code to} only at the version the administrator reviewed (plan P4); returns
     * the rows changed. Concurrent reviews block on the row and then find it no longer PENDING.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update Provider p set p.status = :to, p.rejectionReason = :reason, p.reviewedAt = :at, p.reviewedBy = :by,
                p.updatedAt = :at, p.version = p.version + 1
            where p.id = :id and p.status = com.transportation.transport.provider.domain.ProviderStatus.PENDING
                and p.version = :expectedVersion""")
    int changeStatus(UUID id, long expectedVersion, ProviderStatus to, String reason, Instant at, UUID by);
}

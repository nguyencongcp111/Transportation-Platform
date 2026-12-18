package com.transportation.ride.driver.infra;

import com.transportation.ride.driver.domain.Driver;
import com.transportation.ride.driver.domain.DriverStatus;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DriverRepository extends JpaRepository<Driver, UUID> {

    Optional<Driver> findByUserId(UUID userId);

    Page<Driver> findAllByStatus(DriverStatus status, Pageable pageable);

    /**
     * Moves a profile out of {@code from} only if it is still there at the version the administrator reviewed
     * (plan R5); returns the rows changed.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update Driver d set d.status = :to, d.rejectionReason = :reason, d.reviewedAt = :at, d.reviewedBy = :by,
                d.updatedAt = :at, d.version = d.version + 1
            where d.id = :id and d.status = :from and d.version = :expectedVersion""")
    int changeStatus(UUID id, DriverStatus from, long expectedVersion, DriverStatus to, String reason, Instant at,
            UUID by);
}

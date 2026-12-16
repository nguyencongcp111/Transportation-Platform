package com.transportation.transport.trip.infra;

import com.transportation.transport.trip.domain.Trip;
import com.transportation.transport.trip.domain.TripStatus;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface TripRepository extends JpaRepository<Trip, UUID> {

    /** Conditional status change; returns 0 when the trip was not in {@code from}. */
    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Trip t set t.status = :to, t.updatedAt = :at where t.id = :id and t.status = :from")
    int changeStatus(@Param("id") UUID id, @Param("from") TripStatus from, @Param("to") TripStatus to,
            @Param("at") Instant at);
}

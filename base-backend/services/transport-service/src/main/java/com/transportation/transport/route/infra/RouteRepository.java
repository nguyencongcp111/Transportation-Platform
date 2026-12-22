package com.transportation.transport.route.infra;

import com.transportation.transport.route.domain.Route;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface RouteRepository extends JpaRepository<Route, UUID> {

    Optional<Route> findByIdAndProviderId(UUID id, UUID providerId);

    /** Locks the route row so two edits of its stop list run one after the other (plan C7). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Route r where r.id = :id and r.providerId = :providerId")
    Optional<Route> lockByIdAndProviderId(UUID id, UUID providerId);
}

package com.transportation.transport.trip.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "trip")
public class Trip {

    @Id
    private UUID id;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(name = "route_id", nullable = false)
    private UUID routeId;

    @Column(name = "vehicle_id", nullable = false)
    private UUID vehicleId;

    @Column(name = "departure_time", nullable = false)
    private Instant departureTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TripStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Trip() {
    }

    public static Trip draft(UUID providerId, UUID routeId, UUID vehicleId, Instant departureTime, Instant now) {
        Trip trip = new Trip();
        trip.id = UUID.randomUUID();
        trip.providerId = providerId;
        trip.routeId = routeId;
        trip.vehicleId = vehicleId;
        trip.departureTime = departureTime;
        trip.status = TripStatus.DRAFT;
        trip.createdAt = now;
        trip.updatedAt = now;
        return trip;
    }

    public UUID getId() {
        return id;
    }

    public TripStatus getStatus() {
        return status;
    }

    public Instant getDepartureTime() {
        return departureTime;
    }
}

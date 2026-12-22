package com.transportation.transport.route.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A provider's route; its stops live in route_stop (RouteStopQueries). */
@Entity
@Table(name = "route")
public class Route {

    @Id
    private UUID id;

    @Column(name = "provider_id")
    private UUID providerId;

    private String name;

    @Enumerated(EnumType.STRING)
    private RouteStatus status;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected Route() {
    }

    static Route create(UUID providerId, String name, Instant now) {
        Route route = new Route();
        route.id = UUID.randomUUID();
        route.providerId = providerId;
        route.name = name.trim();
        route.status = RouteStatus.ACTIVE;
        route.createdAt = now;
        route.updatedAt = now;
        return route;
    }

    void rename(String name, Instant now) {
        this.name = name.trim();
        this.updatedAt = now;
    }

    void changeStatus(RouteStatus status, Instant now) {
        this.status = status;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public UUID getProviderId() {
        return providerId;
    }

    public String getName() {
        return name;
    }

    public RouteStatus getStatus() {
        return status;
    }
}

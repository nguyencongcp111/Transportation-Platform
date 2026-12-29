package com.transportation.booking.inventory.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * One row per trip: the trip-level lock target for inventory operations, the sale state and the
 * sale configuration snapshot taken when the trip opened for sale (ADR-002 §4.2, §12).
 * JSON snapshots are stored as JSON text written by the application.
 */
@Entity
@Table(name = "trip_inventory")
public class TripInventory {

    @Id
    @Column(name = "trip_id")
    private UUID tripId;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(name = "departure_time", nullable = false)
    private Instant departureTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TripInventoryStatus status;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "route_stops", nullable = false)
    private String routeStops;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "cancellation_policy", nullable = false)
    private String cancellationPolicy;

    @Column(name = "cancellation_id")
    private UUID cancellationId;

    @Column(name = "cancellation_reason", length = 500)
    private String cancellationReason;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "cancellation_summary")
    private String cancellationSummary;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected TripInventory() {
    }

    public static TripInventory open(UUID tripId, UUID providerId, Instant departureTime, String routeStopsJson,
            String cancellationPolicyJson, Instant now) {
        TripInventory inventory = new TripInventory();
        inventory.tripId = tripId;
        inventory.providerId = providerId;
        inventory.departureTime = departureTime;
        inventory.status = TripInventoryStatus.OPEN;
        inventory.routeStops = routeStopsJson;
        inventory.cancellationPolicy = cancellationPolicyJson;
        inventory.createdAt = now;
        inventory.updatedAt = now;
        return inventory;
    }

    void changeSaleState(TripInventoryStatus target, Instant now) {
        if (status != target) {
            status = target;
            updatedAt = now;
        }
    }

    /** Seats can be held only while the inventory is OPEN and departure is more than the sale cutoff away. */
    public boolean isBookable(Instant now, Duration saleCutoff) {
        return status == TripInventoryStatus.OPEN && now.isBefore(departureTime.minus(saleCutoff));
    }

    public UUID getTripId() {
        return tripId;
    }

    public UUID getProviderId() {
        return providerId;
    }

    public Instant getDepartureTime() {
        return departureTime;
    }

    /** The stops as JSON, an array in the shape of InitInventoryRequest.RouteStopDto. */
    public String getRouteStops() {
        return routeStops;
    }

    public TripInventoryStatus getStatus() {
        return status;
    }
}

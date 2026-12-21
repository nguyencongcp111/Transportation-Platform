package com.transportation.ride.fare.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One version of a vehicle type's fare (VND). Versions are immutable; a change adds a version. */
@Entity
@Table(name = "fare_rule")
public class FareRule {

    @Id
    private UUID id;

    @Column(name = "vehicle_type_id")
    private UUID vehicleTypeId;

    private int version;

    @Column(name = "base_fare")
    private long baseFare;

    @Column(name = "price_per_km")
    private long pricePerKm;

    @Column(name = "price_per_minute")
    private long pricePerMinute;

    @Column(name = "minimum_fare")
    private long minimumFare;

    @Column(name = "effective_from")
    private Instant effectiveFrom;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at")
    private Instant createdAt;

    protected FareRule() {
    }

    static FareRule create(UUID vehicleTypeId, int version, long baseFare, long pricePerKm, long pricePerMinute,
            long minimumFare, UUID createdBy, Instant now) {
        FareRule rule = new FareRule();
        rule.id = UUID.randomUUID();
        rule.vehicleTypeId = vehicleTypeId;
        rule.version = version;
        rule.baseFare = baseFare;
        rule.pricePerKm = pricePerKm;
        rule.pricePerMinute = pricePerMinute;
        rule.minimumFare = minimumFare;
        rule.effectiveFrom = now;
        rule.createdBy = createdBy;
        rule.createdAt = now;
        return rule;
    }

    public UUID getId() {
        return id;
    }

    public UUID getVehicleTypeId() {
        return vehicleTypeId;
    }

    public int getVersion() {
        return version;
    }

    public long getBaseFare() {
        return baseFare;
    }

    public long getPricePerKm() {
        return pricePerKm;
    }

    public long getPricePerMinute() {
        return pricePerMinute;
    }

    public long getMinimumFare() {
        return minimumFare;
    }

    public Instant getEffectiveFrom() {
        return effectiveFrom;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }
}

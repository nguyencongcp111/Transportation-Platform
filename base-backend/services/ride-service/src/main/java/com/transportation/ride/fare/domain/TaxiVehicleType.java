package com.transportation.ride.fare.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** A platform-defined standard taxi vehicle type (D4); created by migration, not by users. */
@Entity
@Table(name = "taxi_vehicle_type")
public class TaxiVehicleType {

    @Id
    private UUID id;

    private String code;

    private String name;

    @Column(name = "seat_count")
    private int seatCount;

    @Column(name = "is_active")
    private boolean active;

    protected TaxiVehicleType() {
    }

    public UUID getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public int getSeatCount() {
        return seatCount;
    }

    public boolean isActive() {
        return active;
    }
}

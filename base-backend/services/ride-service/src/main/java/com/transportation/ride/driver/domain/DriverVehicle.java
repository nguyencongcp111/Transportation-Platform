package com.transportation.ride.driver.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** The vehicle a driver declared (ADR-003 §5.2); reviewed together with the profile. */
@Entity
@Table(name = "driver_vehicle")
public class DriverVehicle {

    @Id
    private UUID id;

    @Column(name = "driver_id")
    private UUID driverId;

    @Column(name = "plate_display")
    private String plateDisplay;

    @Column(name = "plate_normalized")
    private String plateNormalized;

    @Column(name = "make_model")
    private String makeModel;

    private String color;

    @Column(name = "vehicle_type_id")
    private UUID vehicleTypeId;

    @Enumerated(EnumType.STRING)
    private DriverStatus status;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected DriverVehicle() {
    }

    static DriverVehicle declare(UUID driverId, Instant now) {
        DriverVehicle vehicle = new DriverVehicle();
        vehicle.id = UUID.randomUUID();
        vehicle.driverId = driverId;
        vehicle.createdAt = now;
        return vehicle;
    }

    void update(String plate, String makeModel, String color, UUID vehicleTypeId, Instant now) {
        this.plateDisplay = plate.trim();
        this.plateNormalized = PlateNumbers.normalize(plate);
        this.makeModel = makeModel.trim();
        this.color = color.trim();
        this.vehicleTypeId = vehicleTypeId;
        this.status = DriverStatus.PENDING;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public UUID getDriverId() {
        return driverId;
    }

    public String getPlateDisplay() {
        return plateDisplay;
    }

    public String getPlateNormalized() {
        return plateNormalized;
    }

    public String getMakeModel() {
        return makeModel;
    }

    public String getColor() {
        return color;
    }

    public UUID getVehicleTypeId() {
        return vehicleTypeId;
    }

    public DriverStatus getStatus() {
        return status;
    }
}

package com.transportation.ride.driver.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/** A driver profile of the platform (ADR-003 §5). The user is identified by identity-service's user id. */
@Entity
@Table(name = "driver")
public class Driver {

    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "provider_id")
    private UUID providerId;

    @Column(name = "full_name")
    private String fullName;

    private String phone;

    @Column(name = "license_number")
    private String licenseNumber;

    @Enumerated(EnumType.STRING)
    private DriverStatus status;

    @Column(name = "rejection_reason")
    private String rejectionReason;

    @Enumerated(EnumType.STRING)
    private DriverAvailability availability;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "availability_changed_at")
    private Instant availabilityChangedAt;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Version
    private long version;

    protected Driver() {
    }

    static Driver submitNew(UUID userId, String fullName, String phone, String licenseNumber, Instant now) {
        Driver driver = new Driver();
        driver.id = UUID.randomUUID();
        driver.userId = userId;
        driver.availability = DriverAvailability.OFFLINE;
        driver.createdAt = now;
        driver.resubmit(fullName, phone, licenseNumber, now);
        return driver;
    }

    /** New or corrected details go back to review; only allowed while not approved. */
    void resubmit(String fullName, String phone, String licenseNumber, Instant now) {
        this.fullName = fullName.trim();
        this.phone = phone.trim();
        this.licenseNumber = licenseNumber.trim();
        this.status = DriverStatus.PENDING;
        this.rejectionReason = null;
        this.submittedAt = now;
        this.updatedAt = now;
    }

    /** Only an approved driver switches between OFFLINE and AVAILABLE (ADR-003 §7). */
    void changeAvailability(DriverAvailability target, Instant now) {
        this.availability = target;
        this.availabilityChangedAt = now;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public UUID getProviderId() {
        return providerId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getPhone() {
        return phone;
    }

    public String getLicenseNumber() {
        return licenseNumber;
    }

    public DriverStatus getStatus() {
        return status;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public DriverAvailability getAvailability() {
        return availability;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public Instant getReviewedAt() {
        return reviewedAt;
    }

    public UUID getReviewedBy() {
        return reviewedBy;
    }

    public Instant getAvailabilityChangedAt() {
        return availabilityChangedAt;
    }

    /** Changes with every resubmission and review; an administrator reviews one exact version. */
    public long getVersion() {
        return version;
    }
}

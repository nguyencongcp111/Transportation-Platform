package com.transportation.transport.provider.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/**
 * A coach or limousine operator (design §5.1). A user applies with this row; an administrator reviews one exact
 * {@link #getVersion() version} of it. Providers created by the local seed have no applicant.
 */
@Entity
@Table(name = "provider")
public class Provider {

    @Id
    private UUID id;

    private String name;

    @Enumerated(EnumType.STRING)
    private ProviderStatus status;

    private String phone;

    private String email;

    @Column(name = "applicant_user_id")
    private UUID applicantUserId;

    @Column(name = "tax_code")
    private String taxCode;

    private String address;

    @Column(name = "rejection_reason")
    private String rejectionReason;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Version
    private long version;

    protected Provider() {
    }

    static Provider apply(UUID applicantUserId, Details details, Instant now) {
        Provider provider = new Provider();
        provider.id = UUID.randomUUID();
        provider.applicantUserId = applicantUserId;
        provider.createdAt = now;
        provider.resubmit(details, now);
        return provider;
    }

    /** New or corrected details go back to review; only allowed while PENDING or REJECTED. */
    void resubmit(Details details, Instant now) {
        this.name = details.name().trim();
        this.taxCode = details.taxCode().trim();
        this.address = details.address().trim();
        this.phone = details.phone().trim();
        this.email = details.email().trim();
        this.status = ProviderStatus.PENDING;
        this.rejectionReason = null;
        this.submittedAt = now;
        this.updatedAt = now;
    }

    boolean isEditableByApplicant() {
        return status == ProviderStatus.PENDING || status == ProviderStatus.REJECTED;
    }

    /** What the applicant fills in. */
    public record Details(String name, String taxCode, String address, String phone, String email) {
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public ProviderStatus getStatus() {
        return status;
    }

    public String getPhone() {
        return phone;
    }

    public String getEmail() {
        return email;
    }

    public UUID getApplicantUserId() {
        return applicantUserId;
    }

    public String getTaxCode() {
        return taxCode;
    }

    public String getAddress() {
        return address;
    }

    public String getRejectionReason() {
        return rejectionReason;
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

    /** Changes with every resubmission and review. */
    public long getVersion() {
        return version;
    }
}

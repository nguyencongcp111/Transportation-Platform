package com.transportation.identity.user.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;

/** Only changed columns are written, so a profile edit never undoes a lock committed meanwhile. */
@Entity
@DynamicUpdate
@Table(name = "users")
public class User {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 254)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(length = 20, unique = true)
    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserStatus status;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_roles", joinColumns = @JoinColumn(name = "user_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "role", length = 20)
    private Set<Role> roles = new HashSet<>();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected User() {
    }

    public static User create(String email, String passwordHash, String fullName, Set<Role> roles, Instant now) {
        User user = new User();
        user.id = UUID.randomUUID();
        user.email = normalizeEmail(email);
        user.passwordHash = passwordHash;
        user.fullName = fullName.trim();
        user.status = UserStatus.ACTIVE;
        user.roles = roles.isEmpty() ? new HashSet<>() : EnumSet.copyOf(roles);
        user.createdAt = now;
        user.updatedAt = now;
        return user;
    }

    /** Emails are compared and stored trimmed and lowercased. */
    public static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    public void changeProfile(String fullName, String phone, Instant now) {
        this.fullName = fullName.trim();
        changePhone(phone, now);
    }

    public void changePhone(String phone, Instant now) {
        this.phone = phone == null || phone.isBlank() ? null : phone.trim();
        this.updatedAt = now;
    }

    public void changePasswordHash(String passwordHash, Instant now) {
        this.passwordHash = passwordHash;
        this.updatedAt = now;
    }

    /** Adds the role if the user does not have it yet; returns whether anything changed. */
    public boolean grantRole(Role role, Instant now) {
        boolean added = roles.add(role);
        if (added) {
            this.updatedAt = now;
        }
        return added;
    }

    /** Removes the role; an account left without any stays a customer. Returns whether anything changed. */
    public boolean revokeRole(Role role, Instant now) {
        boolean removed = roles.remove(role);
        if (removed) {
            if (roles.isEmpty()) {
                roles.add(Role.CUSTOMER);
            }
            this.updatedAt = now;
        }
        return removed;
    }

    public void lock(Instant now) {
        this.status = UserStatus.LOCKED;
        this.updatedAt = now;
    }

    public void unlock(Instant now) {
        this.status = UserStatus.ACTIVE;
        this.updatedAt = now;
    }

    public boolean isActive() {
        return status == UserStatus.ACTIVE;
    }

    public UUID getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public String getFullName() {
        return fullName;
    }

    public String getPhone() {
        return phone;
    }

    public UserStatus getStatus() {
        return status;
    }

    public Set<Role> getRoles() {
        return Set.copyOf(roles);
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

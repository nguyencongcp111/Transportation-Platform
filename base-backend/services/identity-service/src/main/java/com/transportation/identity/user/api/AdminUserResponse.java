package com.transportation.identity.user.api;

import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** An account as administrators see it. */
public record AdminUserResponse(UUID id, String email, String fullName, String phone, List<String> roles,
        String status, Instant createdAt) {

    static AdminUserResponse from(User user) {
        return new AdminUserResponse(user.getId(), user.getEmail(), user.getFullName(), user.getPhone(),
                user.getRoles().stream().map(Role::claimValue).sorted().toList(), user.getStatus().name(),
                user.getCreatedAt());
    }
}

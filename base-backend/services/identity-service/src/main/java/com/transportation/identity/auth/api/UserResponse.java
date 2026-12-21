package com.transportation.identity.auth.api;

import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.User;
import java.util.List;
import java.util.UUID;

public record UserResponse(UUID id, String email, String fullName, String phone, List<String> roles) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.getPhone(),
                user.getRoles().stream().map(Role::claimValue).sorted().toList());
    }
}

package com.transportation.identity.user.api;

import jakarta.validation.constraints.NotBlank;

/** {@code role} is the lowercase claim value; only {@code provider} can be granted by another service. */
public record GrantRoleRequest(@NotBlank String role) {
}

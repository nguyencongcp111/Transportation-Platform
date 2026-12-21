package com.transportation.identity.auth.api;

import jakarta.validation.constraints.Email;
import com.transportation.identity.common.validation.MaxUtf8Bytes;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 8, max = 72) @MaxUtf8Bytes(72) String password,
        @NotBlank @Size(max = 100) String fullName) {

    /** Surrounding spaces are not part of the email; trimmed before validation. */
    public RegisterRequest {
        email = email == null ? null : email.trim();
    }
}

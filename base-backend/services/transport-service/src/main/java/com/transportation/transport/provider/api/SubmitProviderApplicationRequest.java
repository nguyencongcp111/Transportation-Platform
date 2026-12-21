package com.transportation.transport.provider.api;

import com.transportation.transport.provider.domain.Provider;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Plan P2. The tax code is a Vietnamese MST: 10 digits, or 10 digits, a dash and 3 digits for a branch. */
public record SubmitProviderApplicationRequest(
        @NotBlank @Size(max = 150) String name,
        @NotBlank @Pattern(regexp = "^\\d{10}(-\\d{3})?$") String taxCode,
        @NotBlank @Size(max = 255) String address,
        @NotBlank @Pattern(regexp = "^0\\d{9,10}$") String phone,
        @NotBlank @Email @Size(max = 254) String email) {

    Provider.Details details() {
        return new Provider.Details(name, taxCode, address, phone, email);
    }
}

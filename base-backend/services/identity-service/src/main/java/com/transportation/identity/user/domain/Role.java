package com.transportation.identity.user.domain;

import java.util.Locale;

/** Platform roles. JWT and frontend use the lowercase claim value. */
public enum Role {
    CUSTOMER, PROVIDER, DRIVER, ADMIN, SUPPORTER;

    public String claimValue() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static Role fromClaim(String value) {
        return valueOf(value.toUpperCase(Locale.ROOT));
    }
}

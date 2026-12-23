package com.transportation.identity.user.api;

import com.transportation.identity.user.domain.Role;
import org.springframework.core.convert.converter.Converter;
import org.springframework.stereotype.Component;

/** Reads a role in a query parameter the way the API writes it: lowercase. An unknown role is a 400. */
@Component
class RoleParameterConverter implements Converter<String, Role> {

    @Override
    public Role convert(String claim) {
        return Role.fromClaim(claim);
    }
}

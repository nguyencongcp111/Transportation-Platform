package com.transportation.transport.provideraccess;

import com.transportation.transport.common.error.ApiException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Resolves the caller's provider from ProviderStaff (design §12.2, plan C1). The role in the token is not enough:
 * the user must be staff of an APPROVED provider. Management queries then filter by this provider id only.
 */
@Component
public class ProviderAccess {

    private final JdbcTemplate jdbc;

    public ProviderAccess(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public CurrentProvider require(Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        return jdbc.query("""
                        select s.provider_id, s.position from provider_staff s
                        join provider p on p.id = s.provider_id and p.status = 'APPROVED'
                        where s.user_id = ?""",
                        (rs, i) -> new CurrentProvider(rs.getObject("provider_id", UUID.class), userId,
                                rs.getString("position")), userId)
                .stream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, ProviderAccessErrorCodes.PROVIDER_ACCESS_DENIED,
                        "The account does not belong to an approved provider."));
    }
}

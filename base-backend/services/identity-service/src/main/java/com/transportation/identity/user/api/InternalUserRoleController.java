package com.transportation.identity.user.api;

import com.transportation.identity.user.domain.UserService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Service-to-service role grants (design §12.4): transport-service grants "provider" when an administrator
 * approves a provider. Reached only with X-Internal-Token (InternalTokenFilter); no gateway route.
 */
@RestController
public class InternalUserRoleController {

    private final UserService users;

    public InternalUserRoleController(UserService users) {
        this.users = users;
    }

    @PostMapping("/internal/users/{userId}/roles")
    ResponseEntity<Void> grant(@PathVariable UUID userId, @Valid @RequestBody GrantRoleRequest request) {
        users.grantRoleByService(userId, request.role());
        return ResponseEntity.noContent().build();
    }
}

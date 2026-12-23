package com.transportation.identity.user.api;

import com.transportation.identity.common.api.PageResponse;
import com.transportation.identity.user.domain.Role;
import com.transportation.identity.user.domain.UserAdminService;
import com.transportation.identity.user.domain.UserStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserAdminController {

    private final UserAdminService admin;

    public UserAdminController(UserAdminService admin) {
        this.admin = admin;
    }

    @GetMapping
    PageResponse<AdminUserResponse> list(@RequestParam(required = false) @Size(max = 100) String query,
            @RequestParam(required = false) Role role, @RequestParam(required = false) UserStatus status,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return PageResponse.from(admin.search(query, role, status, page, size), AdminUserResponse::from);
    }

    @GetMapping("/{userId}")
    AdminUserResponse get(@PathVariable UUID userId) {
        return AdminUserResponse.from(admin.get(userId));
    }

    @PostMapping("/{userId}/lock")
    AdminUserResponse lock(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId,
            @Valid @RequestBody LockUserRequest request) {
        return AdminUserResponse.from(admin.lock(actor(jwt), userId, request.reason()));
    }

    @PostMapping("/{userId}/unlock")
    AdminUserResponse unlock(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        return AdminUserResponse.from(admin.unlock(actor(jwt), userId));
    }

    @PutMapping("/{userId}/roles/{role}")
    AdminUserResponse grantRole(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId,
            @PathVariable String role) {
        return AdminUserResponse.from(admin.grantRole(actor(jwt), userId, role));
    }

    @DeleteMapping("/{userId}/roles/{role}")
    AdminUserResponse revokeRole(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId,
            @PathVariable String role) {
        return AdminUserResponse.from(admin.revokeRole(actor(jwt), userId, role));
    }

    @GetMapping("/{userId}/audit-log")
    PageResponse<UserAuditResponse> auditLog(@PathVariable UUID userId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return PageResponse.from(admin.auditLog(userId, page, size), UserAuditResponse::from);
    }

    private static UUID actor(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}

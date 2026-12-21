package com.transportation.identity.user.domain;

import com.transportation.identity.auth.AuthErrorCodes;
import com.transportation.identity.common.error.ApiException;
import com.transportation.identity.user.UserErrorCodes;
import com.transportation.identity.user.infra.UserRepository;
import java.time.Clock;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository users;
    private final Clock clock;

    public UserService(UserRepository users, Clock clock) {
        this.users = users;
        this.clock = clock;
    }

    /** The signed-in user; a token whose user no longer exists is treated as unauthenticated. */
    @Transactional(readOnly = true)
    public User current(UUID userId) {
        return users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                "UNAUTHORIZED", "Authentication is required."));
    }

    @Transactional
    public User updateProfile(UUID userId, String fullName, String phone) {
        User user = current(userId);
        String normalizedPhone = phone == null || phone.isBlank() ? null : phone.trim();
        if (normalizedPhone != null && users.existsByPhoneAndIdNot(normalizedPhone, userId)) {
            throw phoneTaken();
        }
        user.changeProfile(fullName, normalizedPhone, clock.instant());
        try {
            return users.saveAndFlush(user);
        } catch (DataIntegrityViolationException concurrentUpdate) {
            throw phoneTaken();
        }
    }

    @Transactional(readOnly = true)
    public Page<User> list(int page, int size) {
        return users.findAll(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    /** Roles another service may grant; anything else stays an administrator's decision. */
    private static final Set<Role> GRANTABLE_BY_SERVICE = Set.of(Role.PROVIDER);

    /** Grants a role on behalf of another service (design §12.4). Idempotent. */
    @Transactional
    public void grantRoleByService(UUID userId, String roleClaim) {
        Role role;
        try {
            role = Role.fromClaim(roleClaim.trim().toLowerCase(Locale.ROOT));
        } catch (IllegalArgumentException unknown) {
            role = null;
        }
        if (role == null || !GRANTABLE_BY_SERVICE.contains(role)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, UserErrorCodes.ROLE_NOT_GRANTABLE,
                    "This role cannot be granted by a service.");
        }
        User user = users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                UserErrorCodes.USER_NOT_FOUND, "User not found."));
        if (user.grantRole(role, clock.instant())) {
            users.save(user);
        }
    }

    private static ApiException phoneTaken() {
        return new ApiException(HttpStatus.CONFLICT, AuthErrorCodes.PHONE_ALREADY_EXISTS,
                "The phone number is already used by another account.");
    }
}

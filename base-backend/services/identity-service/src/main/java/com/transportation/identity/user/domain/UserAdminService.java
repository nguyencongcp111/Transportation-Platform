package com.transportation.identity.user.domain;

import com.transportation.identity.auth.domain.RefreshTokenService;
import com.transportation.identity.auth.domain.RevocationReason;
import com.transportation.identity.common.error.ApiException;
import com.transportation.identity.user.UserErrorCodes;
import com.transportation.identity.user.infra.UserAuditRepository;
import com.transportation.identity.user.infra.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrators search, lock and assign roles (task 21). A change locks the rows of both accounts and checks the
 * administrator in the database, not only in the token. As nobody may change their own account, at least one
 * administrator always remains. Repeating a change succeeds without a second log entry.
 */
@Service
public class UserAdminService {

    /** Internal accounts only; provider and driver come from their own approval flows. */
    private static final Set<Role> ASSIGNABLE = Set.of(Role.ADMIN, Role.SUPPORTER);

    private final UserRepository users;
    private final UserAuditRepository audit;
    private final RefreshTokenService refreshTokens;
    private final Clock clock;

    public UserAdminService(UserRepository users, UserAuditRepository audit, RefreshTokenService refreshTokens,
            Clock clock) {
        this.users = users;
        this.audit = audit;
        this.refreshTokens = refreshTokens;
        this.clock = clock;
    }

    /** Newest accounts first. {@code query} matches part of the email, name or phone; null filters match all. */
    @Transactional(readOnly = true)
    public Page<User> search(String query, Role role, UserStatus status, int page, int size) {
        Specification<User> filter = (user, q, cb) -> cb.conjunction();
        if (query != null && !query.isBlank()) {
            String pattern = "%" + escapeLike(query.trim().toLowerCase(Locale.ROOT)) + "%";
            filter = filter.and((user, q, cb) -> cb.or(
                    cb.like(cb.lower(user.get("email")), pattern, '\\'),
                    cb.like(cb.lower(user.get("fullName")), pattern, '\\'),
                    cb.like(cb.lower(user.get("phone")), pattern, '\\')));
        }
        if (role != null) {
            filter = filter.and((user, q, cb) -> cb.isMember(role, user.<Set<Role>>get("roles")));
        }
        if (status != null) {
            filter = filter.and((user, q, cb) -> cb.equal(user.get("status"), status));
        }
        return users.findAll(filter, PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.asc("id"))));
    }

    @Transactional(readOnly = true)
    public User get(UUID userId) {
        return users.findById(userId).orElseThrow(UserAdminService::notFound);
    }

    @Transactional(readOnly = true)
    public Page<UserAuditRepository.Row> auditLog(UUID userId, int page, int size) {
        get(userId);
        return audit.history(userId, PageRequest.of(page, size));
    }

    /** Also ends every session: refresh tokens are revoked, issued access tokens live on for at most 15 minutes. */
    @Transactional
    public User lock(UUID actorId, UUID userId, String reason) {
        User user = lockForChange(actorId, userId);
        if (user.isActive()) {
            Instant now = clock.instant();
            user.lock(now);
            audit.save(UserAuditEntry.of(actorId, userId, UserAuditAction.LOCK, null, reason.trim(), now));
            refreshTokens.revokeAll(userId, RevocationReason.ACCOUNT_LOCKED);
        }
        return user;
    }

    @Transactional
    public User unlock(UUID actorId, UUID userId) {
        User user = lockForChange(actorId, userId);
        if (!user.isActive()) {
            Instant now = clock.instant();
            user.unlock(now);
            audit.save(UserAuditEntry.of(actorId, userId, UserAuditAction.UNLOCK, null, null, now));
        }
        return user;
    }

    @Transactional
    public User grantRole(UUID actorId, UUID userId, String roleClaim) {
        Role role = assignable(roleClaim);
        User user = lockForChange(actorId, userId);
        Instant now = clock.instant();
        if (user.grantRole(role, now)) {
            audit.save(UserAuditEntry.of(actorId, userId, UserAuditAction.GRANT_ROLE, role, null, now));
        }
        return user;
    }

    @Transactional
    public User revokeRole(UUID actorId, UUID userId, String roleClaim) {
        Role role = assignable(roleClaim);
        User user = lockForChange(actorId, userId);
        Instant now = clock.instant();
        if (user.revokeRole(role, now)) {
            audit.save(UserAuditEntry.of(actorId, userId, UserAuditAction.REVOKE_ROLE, role, null, now));
        }
        return user;
    }

    /**
     * Must be the first read of users in the transaction: an entity loaded earlier would keep its old state. Two
     * administrators acting on each other lock the rows in the same order; the second one then sees it was locked.
     */
    private User lockForChange(UUID actorId, UUID userId) {
        List<User> locked = users.lockAll(List.of(actorId, userId));
        boolean actorIsAdmin = locked.stream().anyMatch(u -> u.getId().equals(actorId) && u.isActive()
                && u.getRoles().contains(Role.ADMIN));
        if (!actorIsAdmin) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "You do not have permission to perform this action.");
        }
        if (actorId.equals(userId)) {
            throw new ApiException(HttpStatus.CONFLICT, UserErrorCodes.CANNOT_CHANGE_OWN_ACCOUNT,
                    "Administrators cannot change their own account here.");
        }
        return locked.stream().filter(u -> u.getId().equals(userId)).findFirst()
                .orElseThrow(UserAdminService::notFound);
    }

    private static Role assignable(String claim) {
        return ASSIGNABLE.stream().filter(role -> role.claimValue().equals(claim)).findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.UNPROCESSABLE_CONTENT,
                        UserErrorCodes.ROLE_NOT_GRANTABLE, "Administrators cannot assign this role."));
    }

    private static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, UserErrorCodes.USER_NOT_FOUND, "User not found.");
    }
}

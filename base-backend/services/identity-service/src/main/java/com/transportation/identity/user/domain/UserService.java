package com.transportation.identity.user.domain;

import com.transportation.identity.auth.AuthErrorCodes;
import com.transportation.identity.common.error.ApiException;
import com.transportation.identity.user.infra.UserRepository;
import java.time.Clock;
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

    private static ApiException phoneTaken() {
        return new ApiException(HttpStatus.CONFLICT, AuthErrorCodes.PHONE_ALREADY_EXISTS,
                "The phone number is already used by another account.");
    }
}

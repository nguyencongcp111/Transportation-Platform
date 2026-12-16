package com.transportation.identity.user.infra;

import com.transportation.identity.user.domain.User;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, UUID> {

    /** {@code normalizedEmail} must already be normalized with {@link User#normalizeEmail(String)}. */
    Optional<User> findByEmail(String normalizedEmail);

    boolean existsByEmail(String normalizedEmail);

    boolean existsByPhoneAndIdNot(String phone, UUID id);
}

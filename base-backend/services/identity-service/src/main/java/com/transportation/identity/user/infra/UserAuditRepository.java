package com.transportation.identity.user.infra;

import com.transportation.identity.user.domain.UserAuditEntry;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserAuditRepository extends JpaRepository<UserAuditEntry, UUID> {

    interface Row {

        UserAuditEntry getEntry();

        String getActorEmail();
    }

    /** Newest first; {@code pageable} must be unsorted. */
    @Query(value = """
            select a as entry, u.email as actorEmail
            from UserAuditEntry a join User u on u.id = a.actorId
            where a.targetUserId = :target
            order by a.occurredAt desc, a.id""",
            countQuery = "select count(a) from UserAuditEntry a where a.targetUserId = :target")
    Page<Row> history(@Param("target") UUID targetUserId, Pageable pageable);
}

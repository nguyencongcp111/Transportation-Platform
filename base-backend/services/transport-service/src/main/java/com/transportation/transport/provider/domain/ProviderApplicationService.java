package com.transportation.transport.provider.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.provider.ProviderErrorCodes;
import com.transportation.transport.provider.infra.ProviderRepository;
import com.transportation.transport.provider.infra.ProviderStaffQueries;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A user's own provider application: submission and resubmission (task 15, plan P2–P3). */
@Service
public class ProviderApplicationService {

    /** The application and whether this submission created it. */
    public record Submission(Provider provider, boolean created) {
    }

    private final ProviderRepository providers;
    private final ProviderStaffQueries staff;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public ProviderApplicationService(ProviderRepository providers, ProviderStaffQueries staff, JdbcTemplate jdbc,
            Clock clock) {
        this.providers = providers;
        this.staff = staff;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Provider mine(UUID userId) {
        return providers.findByApplicantUserId(userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                ProviderErrorCodes.PROVIDER_APPLICATION_NOT_FOUND, "Provider application not found."));
    }

    /** Creates the application, or resubmits it while PENDING or REJECTED; a reviewed-and-accepted one is locked. */
    @Transactional
    public Submission submit(UUID userId, Provider.Details details) {
        lockSubmissionsOf(userId);
        Instant now = clock.instant();
        String taxCode = details.taxCode().trim();
        Provider provider = providers.findByApplicantUserId(userId).orElse(null);
        boolean created = provider == null;
        if (created) {
            if (staff.isStaffOfAnyProvider(userId)) {
                throw new ApiException(HttpStatus.CONFLICT, ProviderErrorCodes.ALREADY_PROVIDER_STAFF,
                        "The account already belongs to a provider.");
            }
            if (providers.existsByTaxCodeAndStatusNot(taxCode, ProviderStatus.REJECTED)) {
                throw taxCodeTaken();
            }
            provider = Provider.apply(userId, details, now);
        } else {
            if (!provider.isEditableByApplicant()) {
                throw locked();
            }
            if (providers.existsByTaxCodeAndStatusNotAndIdNot(taxCode, ProviderStatus.REJECTED, provider.getId())) {
                throw taxCodeTaken();
            }
            provider.resubmit(details, now);
        }
        try {
            return new Submission(providers.saveAndFlush(provider), created);
        } catch (ObjectOptimisticLockingFailureException reviewedMeanwhile) {
            // The only concurrent writer of an application is an administrator's review: never overwrite it.
            throw locked();
        } catch (DataIntegrityViolationException concurrentSameTaxCode) {
            throw taxCodeTaken();
        }
    }

    /** One submission per user at a time: a double click becomes a resubmission instead of a second insert. */
    private void lockSubmissionsOf(UUID userId) {
        jdbc.query("select pg_advisory_xact_lock(hashtextextended(?, 0))", (RowCallbackHandler) row -> { },
                "provider-application:" + userId);
    }

    private static ApiException locked() {
        return new ApiException(HttpStatus.CONFLICT, ProviderErrorCodes.PROVIDER_APPLICATION_LOCKED,
                "The application was already reviewed and can no longer be changed.");
    }

    private static ApiException taxCodeTaken() {
        return new ApiException(HttpStatus.CONFLICT, ProviderErrorCodes.TAX_CODE_ALREADY_REGISTERED,
                "The tax code is already registered.");
    }
}

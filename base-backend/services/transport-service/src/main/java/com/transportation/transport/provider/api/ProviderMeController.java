package com.transportation.transport.provider.api;

import com.transportation.transport.provider.domain.ProviderApplicationService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The signed-in user's own provider application. Any signed-in user may apply; the applicant always comes from
 * the token subject, never from the client.
 */
@RestController
@RequestMapping("/api/providers/me/application")
public class ProviderMeController {

    private final ProviderApplicationService applications;

    public ProviderMeController(ProviderApplicationService applications) {
        this.applications = applications;
    }

    @GetMapping
    ProviderApplicationResponse mine(@AuthenticationPrincipal Jwt jwt) {
        return ProviderApplicationResponse.from(applications.mine(userId(jwt)));
    }

    @PutMapping
    ResponseEntity<ProviderApplicationResponse> submit(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody SubmitProviderApplicationRequest request) {
        ProviderApplicationService.Submission submission = applications.submit(userId(jwt), request.details());
        return ResponseEntity.status(submission.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(ProviderApplicationResponse.from(submission.provider()));
    }

    private static UUID userId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}

package com.transportation.transport.provider.infra;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.web.RequestIdFilter;
import com.transportation.transport.provider.ProviderErrorCodes;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

/**
 * Calls identity-service internal APIs directly (never through the gateway) with transport's own secret in
 * X-Internal-Token and the current X-Request-Id (design §12.4, ADR-002 §18).
 */
@Component
public class IdentityRoleClient {

    private final RestClient client;

    public IdentityRoleClient(@Value("${transport.identity.base-url}") String baseUrl,
            @Value("${transport.identity.internal-token:}") String token,
            @Value("${transport.identity.timeout:5s}") Duration timeout) {
        if (token == null || token.isBlank()) {
            throw new IllegalStateException("IDENTITY_INTERNAL_TOKEN must be set to call identity-service");
        }
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build());
        factory.setReadTimeout(timeout);
        this.client = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .defaultHeader("X-Internal-Token", token)
                .requestInitializer(request -> {
                    String requestId = MDC.get(RequestIdFilter.MDC_KEY);
                    if (requestId != null) {
                        request.getHeaders().set(RequestIdFilter.HEADER, requestId);
                    }
                })
                .build();
    }

    /** Grants the provider role; identity treats a repeated grant as success. */
    public void grantProvider(UUID userId) {
        try {
            client.post().uri("/internal/users/{userId}/roles", userId).body(Map.of("role", "provider"))
                    .retrieve().toBodilessEntity();
        } catch (ResourceAccessException | HttpServerErrorException e) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, ProviderErrorCodes.IDENTITY_UNAVAILABLE,
                    "The provider role could not be granted right now; try again.");
        } catch (HttpClientErrorException e) {
            // A wrong secret or an unknown user is a configuration or data error, not something to retry.
            throw new IllegalStateException("identity-service refused the provider role grant: " + e.getStatusCode(), e);
        }
    }
}

package com.transportation.booking.common.web;

import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * Stateless JSON API: the seat map and health are public, /internal/** is guarded by {@link InternalTokenFilter}
 * and payment callbacks by their signature, holding and booking seats needs a customer, everything else needs an
 * access token issued by identity-service (design §12.1). CSRF is disabled because the API uses bearer tokens.
 */
@Configuration(proxyBeanMethods = false)
public class SecurityConfig {

    /** Paths that never look at an access token. */
    static final RequestMatcher TOKEN_FREE = new OrRequestMatcher(
            PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.GET, "/api/trips/{tripId}/seats"),
            PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/api/payment-callbacks/**"),
            PathPatternRequestMatcher.withDefaults().matcher("/internal/**"));

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, ProblemDetailsSecurityHandler problems)
            throws Exception {
        http.csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers(TOKEN_FREE).permitAll()
                        .requestMatchers("/api/holds", "/api/holds/**", "/api/bookings", "/api/bookings/**").hasRole("CUSTOMER")
                        .anyRequest().authenticated())
                .oauth2ResourceServer(rs -> rs
                        .bearerTokenResolver(ignoreTokensWhereNotNeeded())
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(rolesConverter()))
                        .authenticationEntryPoint(problems)
                        .accessDeniedHandler(problems))
                .exceptionHandling(e -> e.authenticationEntryPoint(problems).accessDeniedHandler(problems));
        return http.build();
    }

    /**
     * The frontend sends its access token on every call. The seat map ignores it, so an expired token or an
     * unreachable identity-service (JWKS) never hides the seats, which need no user.
     */
    static BearerTokenResolver ignoreTokensWhereNotNeeded() {
        DefaultBearerTokenResolver resolver = new DefaultBearerTokenResolver();
        return request -> TOKEN_FREE.matches(request) ? null : resolver.resolve(request);
    }

    /** Maps the "roles" claim (lowercase) to ROLE_<UPPERCASE> authorities. */
    static Converter<Jwt, AbstractAuthenticationToken> rolesConverter() {
        return jwt -> {
            List<String> roles = jwt.getClaimAsStringList("roles");
            List<SimpleGrantedAuthority> authorities = roles == null ? List.of() : roles.stream()
                    .map(r -> new SimpleGrantedAuthority("ROLE_" + r.toUpperCase(Locale.ROOT)))
                    .toList();
            return new JwtAuthenticationToken(jwt, authorities, jwt.getSubject());
        };
    }
}

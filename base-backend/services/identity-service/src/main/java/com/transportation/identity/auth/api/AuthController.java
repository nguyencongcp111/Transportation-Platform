package com.transportation.identity.auth.api;

import com.transportation.identity.auth.domain.AuthService;
import com.transportation.identity.auth.infra.JwtProperties;
import com.transportation.identity.common.error.ApiException;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final RefreshCookies cookies;
    private final JwtProperties jwtProperties;

    public AuthController(AuthService authService, RefreshCookies cookies, JwtProperties jwtProperties) {
        this.authService = authService;
        this.cookies = cookies;
        this.jwtProperties = jwtProperties;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    AuthResponse register(@Valid @RequestBody RegisterRequest request, HttpServletResponse response) {
        return respond(authService.register(request.email(), request.password(), request.fullName()), response);
    }

    @PostMapping("/login")
    AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletResponse response) {
        return respond(authService.login(request.email(), request.password()), response);
    }

    @PostMapping("/refresh")
    AuthResponse refresh(@CookieValue(name = RefreshCookies.NAME, required = false) String refreshToken,
            HttpServletResponse response) {
        try {
            return respond(authService.refresh(refreshToken), response);
        } catch (ApiException e) {
            cookies.clear(response);
            throw e;
        }
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(@CookieValue(name = RefreshCookies.NAME, required = false) String refreshToken,
            HttpServletResponse response) {
        authService.logout(refreshToken);
        cookies.clear(response);
    }

    public AuthResponse respond(AuthService.Session session, HttpServletResponse response) {
        cookies.set(response, session.refreshToken());
        return new AuthResponse(session.accessToken().token(), "Bearer",
                jwtProperties.accessTokenTtl().toSeconds(), UserResponse.from(session.user()));
    }
}

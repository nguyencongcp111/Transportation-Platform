package com.transportation.identity.user.api;

import com.transportation.identity.auth.api.AuthResponse;
import com.transportation.identity.auth.api.UserResponse;
import com.transportation.identity.auth.domain.AuthService;
import com.transportation.identity.auth.api.AuthController;
import com.transportation.identity.user.domain.UserService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's own profile. The user id always comes from the token, never from the client. */
@RestController
@RequestMapping("/api/users/me")
public class MeController {

    private final UserService userService;
    private final AuthService authService;
    private final AuthController authController;

    public MeController(UserService userService, AuthService authService, AuthController authController) {
        this.userService = userService;
        this.authService = authService;
        this.authController = authController;
    }

    @GetMapping
    UserResponse me(@AuthenticationPrincipal Jwt jwt) {
        return UserResponse.from(userService.current(userId(jwt)));
    }

    @PatchMapping
    UserResponse update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateProfileRequest request) {
        return UserResponse.from(userService.updateProfile(userId(jwt), request.fullName(), request.phone()));
    }

    /** Revokes every other session and keeps this device signed in with a new refresh token. */
    @PostMapping("/password")
    AuthResponse changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChangePasswordRequest request,
            HttpServletResponse response) {
        return authController.respond(
                authService.changePassword(userId(jwt), request.currentPassword(), request.newPassword()), response);
    }

    /** Grants the driver role and returns a new session whose token carries it (ADR-003 §5.1). */
    @PostMapping("/driver-registration")
    AuthResponse registerAsDriver(@AuthenticationPrincipal Jwt jwt, HttpServletResponse response) {
        return authController.respond(authService.registerAsDriver(userId(jwt)), response);
    }

    private static UUID userId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}

package com.transportation.identity.auth;

/** Business error codes of the authentication and profile features. */
public final class AuthErrorCodes {

    public static final String EMAIL_ALREADY_EXISTS = "EMAIL_ALREADY_EXISTS";
    public static final String INVALID_CREDENTIALS = "INVALID_CREDENTIALS";
    public static final String ACCOUNT_LOCKED = "ACCOUNT_LOCKED";
    public static final String INVALID_REFRESH_TOKEN = "INVALID_REFRESH_TOKEN";
    public static final String PHONE_ALREADY_EXISTS = "PHONE_ALREADY_EXISTS";
    public static final String INVALID_CURRENT_PASSWORD = "INVALID_CURRENT_PASSWORD";

    private AuthErrorCodes() {
    }
}

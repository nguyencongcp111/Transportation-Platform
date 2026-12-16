package com.transportation.gateway.error;

/** Error codes for failures raised by the gateway itself (service errors pass through unchanged). */
public final class GatewayErrorCodes {

    public static final String ROUTE_NOT_FOUND = "ROUTE_NOT_FOUND";
    public static final String METHOD_NOT_ALLOWED = "METHOD_NOT_ALLOWED";
    public static final String BAD_REQUEST = "BAD_REQUEST";
    public static final String BAD_GATEWAY = "BAD_GATEWAY";
    public static final String SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE";
    public static final String GATEWAY_TIMEOUT = "GATEWAY_TIMEOUT";
    public static final String INTERNAL_ERROR = "INTERNAL_ERROR";

    private GatewayErrorCodes() {
    }
}

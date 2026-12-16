package com.transportation.gateway.error;

import com.transportation.gateway.web.RequestIdWebFilter;
import java.io.IOException;
import java.net.ConnectException;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.webflux.error.ErrorWebExceptionHandler;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

/**
 * Turns errors raised by the gateway itself (no route, upstream unreachable or too slow,
 * unexpected failures) into RFC 9457 Problem Details with {@code code} and {@code requestId}.
 * Responses produced by services are proxied unchanged and never reach this handler.
 */
@Component
@Order(-2) // before Spring Boot's default error handler
public class GatewayErrorHandler implements ErrorWebExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GatewayErrorHandler.class);

    private final JsonMapper jsonMapper;

    public GatewayErrorHandler(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    record GatewayError(HttpStatus status, String code, String detail) {
    }

    @Override
    public Mono<Void> handle(ServerWebExchange exchange, Throwable ex) {
        ServerHttpResponse response = exchange.getResponse();
        if (response.isCommitted()) {
            return Mono.error(ex);
        }
        GatewayError error = classify(ex);
        logError(error, ex);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", "about:blank");
        body.put("title", error.status().getReasonPhrase());
        body.put("status", error.status().value());
        body.put("detail", error.detail());
        body.put("instance", exchange.getRequest().getPath().value());
        body.put("code", error.code());
        body.put("requestId", exchange.getAttribute(RequestIdWebFilter.ATTRIBUTE));

        byte[] bytes = jsonMapper.writeValueAsString(body).getBytes(StandardCharsets.UTF_8);
        response.setStatusCode(error.status());
        response.getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        response.getHeaders().setContentLength(bytes.length);
        DataBuffer buffer = response.bufferFactory().wrap(bytes);
        return response.writeWith(Mono.just(buffer));
    }

    static GatewayError classify(Throwable ex) {
        // Could not reach the upstream at all: refused, connect timeout, unknown host.
        if (hasCause(ex, ConnectException.class) || hasCause(ex, UnknownHostException.class)) {
            return unavailable();
        }
        if (hasCause(ex, TimeoutException.class)) {
            return timeout();
        }
        // Reached the upstream but the exchange broke (premature close, connection reset).
        if (hasCause(ex, IOException.class)) {
            return new GatewayError(HttpStatus.BAD_GATEWAY, GatewayErrorCodes.BAD_GATEWAY,
                    "The upstream service closed the connection unexpectedly.");
        }
        if (ex instanceof ResponseStatusException rse) {
            HttpStatus status = HttpStatus.resolve(rse.getStatusCode().value());
            if (status == null) {
                return internal();
            }
            return switch (status) {
                case NOT_FOUND -> new GatewayError(status, GatewayErrorCodes.ROUTE_NOT_FOUND,
                        "No route matches this path.");
                case METHOD_NOT_ALLOWED -> new GatewayError(status, GatewayErrorCodes.METHOD_NOT_ALLOWED,
                        "HTTP method is not supported for this resource.");
                case SERVICE_UNAVAILABLE -> unavailable();
                case GATEWAY_TIMEOUT -> timeout();
                default -> status.is4xxClientError()
                        ? new GatewayError(status, GatewayErrorCodes.BAD_REQUEST, status.getReasonPhrase())
                        : internal();
            };
        }
        return internal();
    }

    private static GatewayError unavailable() {
        return new GatewayError(HttpStatus.SERVICE_UNAVAILABLE, GatewayErrorCodes.SERVICE_UNAVAILABLE,
                "The upstream service is unavailable.");
    }

    private static GatewayError timeout() {
        return new GatewayError(HttpStatus.GATEWAY_TIMEOUT, GatewayErrorCodes.GATEWAY_TIMEOUT,
                "The upstream service did not respond in time.");
    }

    private static GatewayError internal() {
        return new GatewayError(HttpStatus.INTERNAL_SERVER_ERROR, GatewayErrorCodes.INTERNAL_ERROR,
                "An unexpected error occurred.");
    }

    private static boolean hasCause(Throwable ex, Class<? extends Throwable> type) {
        for (Throwable t = ex; t != null; t = t.getCause()) {
            if (type.isInstance(t)) {
                return true;
            }
        }
        return false;
    }

    private static void logError(GatewayError error, Throwable ex) {
        if (error.status() == HttpStatus.INTERNAL_SERVER_ERROR) {
            log.error("Unhandled gateway error", ex);
        } else if (error.status().is5xxServerError()) {
            log.warn("{}: {}", error.code(), ex.toString());
        }
    }
}

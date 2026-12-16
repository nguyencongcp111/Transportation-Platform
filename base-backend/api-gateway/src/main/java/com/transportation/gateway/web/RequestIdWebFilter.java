package com.transportation.gateway.web;

import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

/**
 * Entry point of request correlation: keeps a valid incoming {@code X-Request-Id} or generates a
 * UUID, forwards it to the upstream service, returns it in the response and writes one access-log
 * line per request with that id. (Full MDC propagation inside WebFlux is out of Base scope.)
 */
@Component
public final class RequestIdWebFilter implements WebFilter, Ordered {

    public static final String HEADER = "X-Request-Id";
    public static final String ATTRIBUTE = "requestId";

    private static final Pattern VALID = Pattern.compile("^[A-Za-z0-9._-]{1,64}$");
    private static final Logger accessLog = LoggerFactory.getLogger("gateway.access");

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        String requestId = resolve(exchange.getRequest().getHeaders().getFirst(HEADER));
        long startNanos = System.nanoTime();

        ServerHttpRequest request = exchange.getRequest().mutate()
                .headers(headers -> headers.set(HEADER, requestId))
                .build();
        ServerWebExchange mutated = exchange.mutate().request(request).build();
        mutated.getAttributes().put(ATTRIBUTE, requestId);
        // Set just before the response is committed so it also covers error responses and
        // overrides any value copied from the upstream response.
        mutated.getResponse().beforeCommit(() -> {
            mutated.getResponse().getHeaders().set(HEADER, requestId);
            return Mono.empty();
        });

        return chain.filter(mutated)
                .contextWrite(context -> context.put(ATTRIBUTE, requestId))
                .doFinally(signal -> logAccess(mutated, requestId, startNanos));
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }

    private static void logAccess(ServerWebExchange exchange, String requestId, long startNanos) {
        MDC.put(ATTRIBUTE, requestId);
        try {
            var status = exchange.getResponse().getStatusCode();
            accessLog.info("{} {} {} {}ms",
                    exchange.getRequest().getMethod(),
                    exchange.getRequest().getPath().value(),
                    status != null ? status.value() : "-",
                    (System.nanoTime() - startNanos) / 1_000_000);
        } finally {
            MDC.remove(ATTRIBUTE);
        }
    }

    private static String resolve(String incoming) {
        return incoming != null && VALID.matcher(incoming).matches()
                ? incoming
                : UUID.randomUUID().toString();
    }
}

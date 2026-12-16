package com.transportation.gateway;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Minimal fake upstream service on a random port, built on the JDK HTTP server (no extra dependency). */
final class StubUpstream implements AutoCloseable {

    private final HttpServer server;
    private final Map<String, String> lastHeaders = new ConcurrentHashMap<>();
    private volatile String lastPath;
    private volatile int status = 200;
    private volatile String body = "{}";
    private volatile String contentType = "application/json";
    private volatile Duration delay = Duration.ZERO;
    private final Map<String, String> extraHeaders = new ConcurrentHashMap<>();

    StubUpstream() {
        try {
            server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        server.createContext("/", exchange -> {
            lastPath = exchange.getRequestURI().getRawPath();
            exchange.getRequestHeaders().forEach((name, values) -> lastHeaders.put(name.toLowerCase(), values.get(0)));
            sleep(delay);
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", contentType);
            extraHeaders.forEach((name, value) -> exchange.getResponseHeaders().add(name, value));
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        server.start();
    }

    String url() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    void respond(int status, String body) {
        respond(status, body, "application/json");
    }

    void respond(int status, String body, String contentType) {
        this.status = status;
        this.body = body;
        this.contentType = contentType;
    }

    void respondWithHeader(String name, String value) {
        extraHeaders.put(name, value);
    }

    void delay(Duration delay) {
        this.delay = delay;
    }

    String lastPath() {
        return lastPath;
    }

    String lastHeader(String name) {
        return lastHeaders.get(name.toLowerCase());
    }

    void reset() {
        lastPath = null;
        lastHeaders.clear();
        respond(200, "{}");
        delay = Duration.ZERO;
        extraHeaders.clear();
    }

    @Override
    public void close() {
        server.stop(0);
    }

    private static void sleep(Duration duration) {
        try {
            Thread.sleep(duration);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}

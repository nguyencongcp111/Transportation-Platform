package com.transportation.transport.support;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Function;

/** Fake booking-service on a random port (JDK HTTP server). Records requests; responses are programmable. */
public final class StubBooking implements AutoCloseable {

    public record Request(String method, String path, String body, Map<String, String> headers) {
    }

    public record Reply(int status, String body) {
    }

    private final HttpServer server;
    private final List<Request> requests = new CopyOnWriteArrayList<>();
    private final Map<String, Function<Request, Reply>> handlers = new ConcurrentHashMap<>();
    private volatile boolean down;

    public StubBooking() {
        try {
            server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        server.createContext("/", exchange -> {
            if (down) {
                exchange.close(); // drop the connection: looks like a crashed service
                return;
            }
            Map<String, String> headers = new ConcurrentHashMap<>();
            exchange.getRequestHeaders().forEach((k, v) -> headers.put(k.toLowerCase(), v.getFirst()));
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            Request request = new Request(exchange.getRequestMethod(), exchange.getRequestURI().getPath(), body, headers);
            requests.add(request);
            Reply reply = handlers.entrySet().stream()
                    .filter(e -> request.path().startsWith(e.getKey()))
                    .map(e -> e.getValue().apply(request))
                    .findFirst().orElse(new Reply(404, "{}"));
            byte[] bytes = reply.body().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(reply.status(), bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        server.start();
    }

    public String url() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    public void on(String pathPrefix, Function<Request, Reply> handler) {
        handlers.put(pathPrefix, handler);
    }

    public void down(boolean down) {
        this.down = down;
    }

    public List<Request> requests() {
        return List.copyOf(requests);
    }

    public List<Request> requestsTo(String pathPrefix) {
        return requests.stream().filter(r -> r.path().startsWith(pathPrefix)).toList();
    }

    public void reset() {
        requests.clear();
        handlers.clear();
        down = false;
    }

    @Override
    public void close() {
        server.stop(0);
    }
}

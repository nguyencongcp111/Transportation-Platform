package com.transportation.simulator;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;

/** Receives callbacks like a merchant service: answers the queued statuses first, then 200. */
public final class StubMerchant implements AutoCloseable {

    public record Received(String body, String timestamp, String signature) {
    }

    private final HttpServer server;
    private final List<Received> received = new CopyOnWriteArrayList<>();
    private final Queue<Integer> statuses = new ConcurrentLinkedQueue<>();

    public StubMerchant() {
        try {
            server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        server.createContext("/", exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            Integer status = statuses.poll();
            received.add(new Received(body, exchange.getRequestHeaders().getFirst("X-Simulator-Timestamp"),
                    exchange.getRequestHeaders().getFirst("X-Simulator-Signature")));
            exchange.sendResponseHeaders(status == null ? 200 : status, -1);
            exchange.close();
        });
        server.start();
    }

    public String url() {
        return "http://localhost:" + server.getAddress().getPort() + "/callback";
    }

    public void answer(Integer... first) {
        statuses.addAll(List.of(first));
    }

    public List<Received> received() {
        return List.copyOf(received);
    }

    public void reset() {
        received.clear();
        statuses.clear();
    }

    @Override
    public void close() {
        server.stop(0);
    }
}

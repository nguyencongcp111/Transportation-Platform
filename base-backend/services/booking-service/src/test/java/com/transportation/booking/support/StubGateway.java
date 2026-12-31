package com.transportation.booking.support;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.function.UnaryOperator;

/**
 * Fake payment provider on a random port. Accepts every payment and refund by default: the transaction reference is derived
 * from the paymentId, so a repeated request gets the same answer. Queue other behaviour with the methods below.
 */
public final class StubGateway {

    private record Behaviour(int status, String body, Duration delay) {
    }

    private final HttpServer server;
    private final List<String> requests = new CopyOnWriteArrayList<>();
    private final Queue<Behaviour> next = new ConcurrentLinkedQueue<>();
    private final List<String> refundKeys = new CopyOnWriteArrayList<>();
    private final Queue<Behaviour> nextRefunds = new ConcurrentLinkedQueue<>();
    private volatile boolean down;

    public StubGateway() {
        try {
            server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        server.setExecutor(Executors.newCachedThreadPool(task -> {
            Thread thread = new Thread(task, "stub-gateway");
            thread.setDaemon(true);
            return thread;
        }));
        server.createContext("/simulator/payments", exchange -> answer(exchange, next, body -> {
            requests.add(body);
            String ref = "SIM-" + body.replaceAll(".*\"paymentId\":\"([^\"]+)\".*", "$1");
            return """
                    {"gatewayTransactionRef":"%s","qrPayload":"http://bank.test/%s"}""".formatted(ref, ref);
        }));
        server.createContext("/simulator/refunds", exchange -> answer(exchange, nextRefunds, body -> {
            String key = exchange.getRequestHeaders().getFirst("Idempotency-Key");
            refundKeys.add(key);
            return "{\"gatewayRefundRef\":\"RF-%s\"}".formatted(key);
        }));
        server.start();
    }

    /** {@code accepted} notes the request and gives the answer used unless other behaviour is queued. */
    private void answer(HttpExchange exchange, Queue<Behaviour> queued, UnaryOperator<String> accepted)
            throws IOException {
        String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        if (down) {
            exchange.close(); // drops the connection, like a crashed service
            return;
        }
        String usual = accepted.apply(body);
        Behaviour behaviour = queued.poll();
        if (behaviour != null) {
            sleep(behaviour.delay());
        }
        byte[] answer = (behaviour != null && behaviour.body() != null ? behaviour.body() : usual)
                .getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(behaviour == null ? 201 : behaviour.status(), answer.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(answer);
        }
    }

    public String url() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    /** The next request is refused with this status and Problem Details code. */
    public void refuseNext(int status, String code) {
        next.add(refusal(status, code));
    }

    public void refuseNextRefund(int status, String code) {
        nextRefunds.add(refusal(status, code));
    }

    private static Behaviour refusal(int status, String code) {
        return new Behaviour(status, "{\"status\":%d,\"code\":\"%s\"}".formatted(status, code), Duration.ZERO);
    }

    /** The next refund is made, but the answer comes late. */
    public void answerRefundLate(Duration delay) {
        nextRefunds.add(new Behaviour(201, null, delay));
    }

    /** The Idempotency-Key of every refund request since the last reset. */
    public List<String> refundKeys() {
        return List.copyOf(refundKeys);
    }

    /** The next request is accepted, but the answer comes late. */
    public void answerLate(Duration delay) {
        next.add(new Behaviour(201, null, delay));
    }

    public void down(boolean down) {
        this.down = down;
    }

    /** Bodies of the requests received since the last reset. */
    public List<String> requests() {
        return List.copyOf(requests);
    }

    public void reset() {
        requests.clear();
        next.clear();
        refundKeys.clear();
        nextRefunds.clear();
        down = false;
    }

    private static void sleep(Duration duration) {
        try {
            Thread.sleep(duration);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}

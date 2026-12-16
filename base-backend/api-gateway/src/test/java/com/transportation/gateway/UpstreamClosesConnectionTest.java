package com.transportation.gateway;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.net.Socket;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

/** Upstream accepts the connection and closes it without answering (e.g. service restarted mid-request). */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
@ActiveProfiles("test")
class UpstreamClosesConnectionTest {

    static final ServerSocket closingServer = openClosingServer();

    @DynamicPropertySource
    static void identityUrl(DynamicPropertyRegistry registry) {
        registry.add("IDENTITY_SERVICE_URL", () -> "http://localhost:" + closingServer.getLocalPort());
    }

    @AfterAll
    static void stop() throws IOException {
        closingServer.close();
    }

    @Autowired
    WebTestClient client;

    @Test
    void prematureCloseReturns502Problem() {
        client.get().uri("/api/users/ping").exchange()
                .expectStatus().isEqualTo(502)
                .expectHeader().contentTypeCompatibleWith("application/problem+json")
                .expectBody()
                .jsonPath("$.code").isEqualTo("BAD_GATEWAY")
                .jsonPath("$.detail").isEqualTo("The upstream service closed the connection unexpectedly.")
                .jsonPath("$.requestId").isNotEmpty();
    }

    private static ServerSocket openClosingServer() {
        try {
            ServerSocket server = new ServerSocket(0);
            Thread acceptor = new Thread(() -> {
                while (!server.isClosed()) {
                    try (Socket socket = server.accept()) {
                        socket.getInputStream().read(new byte[1024]); // read the request, then hang up
                    } catch (IOException ignored) {
                        // server closed
                    }
                }
            });
            acceptor.setDaemon(true);
            acceptor.start();
            return server;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}

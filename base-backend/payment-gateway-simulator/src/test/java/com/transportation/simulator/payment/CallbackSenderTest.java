package com.transportation.simulator.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.simulator.StubMerchant.Received;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CallbackSenderTest extends SimulatorTestSupport {

    private List<Received> received(String ref) {
        return merchant.received().stream().filter(callback -> callback.body().contains(ref)).toList();
    }

    /** Waits for this many callbacks, then a little longer to catch any that should not come. */
    private List<Received> callbacks(String ref, int count) {
        await().atMost(Duration.ofSeconds(10)).until(() -> received(ref).size() >= count);
        await().during(Duration.ofMillis(300)).atMost(Duration.ofSeconds(2))
                .until(() -> received(ref).size() == count);
        return received(ref);
    }

    @Test
    void sendsASignedCallback() throws Exception {
        UUID paymentId = UUID.randomUUID();
        String ref = created(paymentId);
        decide(ref, "{\"result\":\"SUCCEEDED\"}").andExpect(status().isAccepted());
        Received callback = callbacks(ref, 1).getFirst();
        assertThat((String) JsonPath.read(callback.body(), "$.paymentId")).isEqualTo(paymentId.toString());
        assertThat((String) JsonPath.read(callback.body(), "$.gatewayTransactionRef")).isEqualTo(ref);
        assertThat((String) JsonPath.read(callback.body(), "$.result")).isEqualTo("SUCCEEDED");
        assertThat((Integer) JsonPath.read(callback.body(), "$.amount")).isEqualTo(550_000);
        assertThat((String) JsonPath.read(callback.body(), "$.occurredAt")).isEqualTo("2026-12-16T03:00:00Z");
        assertThat((String) JsonPath.read(callback.body(), "$.eventId")).isNotBlank();
        assertThat(callback.timestamp()).isEqualTo("1797390000");
        assertThat(callback.signature()).isEqualTo(
                CallbackSignature.sign("test-simulator-secret", callback.timestamp(), callback.body()));
    }

    @Test
    void duplicatesShareOneEventId() throws Exception {
        String ref = created(UUID.randomUUID());
        decide(ref, "{\"result\":\"SUCCEEDED\",\"duplicateCallbacks\":2}");
        assertThat(callbacks(ref, 3)).extracting(Received::body).containsOnly(received(ref).getFirst().body());
    }

    @Test
    void retriesOnServerErrorsOnly() throws Exception {
        merchant.answer(503, 503);
        String retried = created(UUID.randomUUID());
        decide(retried, "{\"result\":\"SUCCEEDED\"}");
        callbacks(retried, 3);
        merchant.answer(401);
        String refused = created(UUID.randomUUID());
        decide(refused, "{\"result\":\"SUCCEEDED\"}");
        callbacks(refused, 1);
    }

    @Test
    void anUnansweredPaymentExpires() throws Exception {
        String ref = created(UUID.randomUUID());
        payments.expireDue();
        view(ref).andExpect(jsonPath("$.status").value("PENDING"));
        clock.advance(Duration.ofSeconds(540));
        payments.expireDue();
        payments.expireDue();
        assertThat((String) JsonPath.read(callbacks(ref, 1).getFirst().body(), "$.result")).isEqualTo("EXPIRED");
        view(ref).andExpect(jsonPath("$.status").value("EXPIRED")).andExpect(jsonPath("$.remainingSeconds").value(0));
    }

    @Test
    void aDelayedResultIsSentLaterEvenAfterTheDeadline() throws Exception {
        String ref = created(UUID.randomUUID());
        decide(ref, "{\"result\":\"SUCCEEDED\",\"delaySeconds\":1}").andExpect(status().isAccepted());
        assertThat(received(ref)).isEmpty();
        clock.advance(Duration.ofSeconds(600));
        payments.expireDue();
        assertThat((String) JsonPath.read(callbacks(ref, 1).getFirst().body(), "$.result")).isEqualTo("SUCCEEDED");
    }
}

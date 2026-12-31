package com.transportation.simulator.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SimulatedPaymentsTest extends SimulatorTestSupport {

    @Test
    void aNewPaymentWaitsForTheBank() throws Exception {
        String ref = ref(create(UUID.randomUUID(), DEADLINE, merchant.url()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.deadline").value(DEADLINE.toString())));
        view(ref).andExpect(status().isOk())
                .andExpect(jsonPath("$.gatewayTransactionRef").value(ref))
                .andExpect(jsonPath("$.amount").value(550_000))
                .andExpect(jsonPath("$.description").value("TPABC23456"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.remainingSeconds").value(540));
    }

    @Test
    void aRepeatedPaymentIdReturnsTheSameTransaction() throws Exception {
        UUID paymentId = UUID.randomUUID();
        String ref = created(paymentId);
        create(paymentId, DEADLINE, merchant.url()).andExpect(status().isOk())
                .andExpect(jsonPath("$.gatewayTransactionRef").value(ref))
                .andExpect(jsonPath("$.qrPayload").value("http://localhost:5173/bank-simulator/" + ref));
        create(UUID.randomUUID(), DEADLINE, merchant.url()).andExpect(status().isCreated())
                .andExpect(result -> assertThat(result.getResponse().getContentAsString()).doesNotContain(ref));
    }

    @Test
    void refusesAPaymentAfterItsDeadline() throws Exception {
        create(UUID.randomUUID(), clock.instant(), merchant.url()).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAYMENT_DEADLINE_PASSED"));
        String ref = created(UUID.randomUUID());
        clock.advance(Duration.ofSeconds(540));
        decide(ref, "{\"result\":\"SUCCEEDED\"}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAYMENT_DEADLINE_PASSED"));
    }

    @Test
    void aResultIsFinal() throws Exception {
        String ref = created(UUID.randomUUID());
        decide(ref, "{\"result\":\"FAILED\"}").andExpect(status().isAccepted());
        view(ref).andExpect(jsonPath("$.status").value("FAILED"));
        decide(ref, "{\"result\":\"SUCCEEDED\"}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAYMENT_ALREADY_DECIDED"));
    }

    @Test
    void refusesUnknownTransactionsAndOddRequests() throws Exception {
        view("nope").andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("PAYMENT_NOT_FOUND"));
        decide("nope", "{\"result\":\"FAILED\"}").andExpect(status().isNotFound());
        String ref = created(UUID.randomUUID());
        decide(ref, "{\"result\":\"SUCCEEDED\",\"delaySeconds\":901}").andExpect(status().isUnprocessableContent());
        decide(ref, "{\"result\":\"SUCCEEDED\",\"duplicateCallbacks\":4}")
                .andExpect(status().isUnprocessableContent());
        decide(ref, "{\"result\":\"PENDING\"}").andExpect(status().isBadRequest());
        decide(ref, "{}").andExpect(status().isUnprocessableContent());
        view(ref).andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void refusesForeignCallbackUrls() throws Exception {
        create(UUID.randomUUID(), DEADLINE, "http://evil.test/x").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("CALLBACK_URL_NOT_ALLOWED"));
    }
}

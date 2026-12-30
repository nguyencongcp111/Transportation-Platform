package com.transportation.simulator.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class SimulatedRefundsTest extends SimulatorTestSupport {

    private String paid() throws Exception {
        String ref = created(UUID.randomUUID());
        decide(ref, "{\"result\":\"SUCCEEDED\"}").andExpect(status().isAccepted());
        return ref;
    }

    private ResultActions refund(String key, String ref, long amount) throws Exception {
        var request = post("/simulator/refunds").contentType(APPLICATION_JSON)
                .content("{\"gatewayTransactionRef\":\"%s\",\"amount\":%d}".formatted(ref, amount));
        if (key != null) {
            request.header("Idempotency-Key", key);
        }
        return mvc.perform(request);
    }

    private static String refundRef(ResultActions refund) throws Exception {
        return JsonPath.read(refund.andReturn().getResponse().getContentAsString(), "$.gatewayRefundRef");
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }

    @Test
    void refundsAPaidPayment() throws Exception {
        String refund = refundRef(refund(key(), paid(), 550_000).andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount").value(550_000))
                .andExpect(jsonPath("$.refundedAt").value(clock.instant().toString())));
        assertThat(refund).startsWith("RF");
    }

    @Test
    void repeatingTheKeyGivesTheSameRefund() throws Exception {
        String ref = paid();
        String key = key();
        String first = refundRef(refund(key, ref, 550_000));
        assertThat(refundRef(refund(key, ref, 550_000).andExpect(status().isOk()))).isEqualTo(first);
    }

    @Test
    void anotherKeyCannotRefundAgain() throws Exception {
        String ref = paid();
        refund(key(), ref, 200_000).andExpect(status().isCreated());
        refund(key(), ref, 200_000).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAYMENT_ALREADY_REFUNDED"));
    }

    @Test
    void onlyPaidPaymentsAreRefunded() throws Exception {
        String ref = created(UUID.randomUUID());
        refund(key(), ref, 550_000).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAYMENT_NOT_PAID"));
        decide(ref, "{\"result\":\"FAILED\"}");
        refund(key(), ref, 550_000).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAYMENT_NOT_PAID"));
        refund(key(), "nope", 550_000).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PAYMENT_NOT_FOUND"));
    }

    @Test
    void neverMoreThanWasPaid() throws Exception {
        String ref = paid();
        refund(key(), ref, 550_001).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("REFUND_TOO_LARGE"));
        refund(key(), ref, 0).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        refund(key(), ref, 550_000).andExpect(status().isCreated());
    }

    @Test
    void theKeyIsRequired() throws Exception {
        String ref = paid();
        refund(null, ref, 550_000).andExpect(status().isBadRequest());
        refund("abc", ref, 550_000).andExpect(status().isBadRequest());
    }

    @RepeatedTest(20)
    void twoRequestsAtOnceMakeOneRefund() throws Exception {
        String ref = paid();
        String key = key();
        CyclicBarrier start = new CyclicBarrier(2);
        Callable<String> call = () -> {
            start.await();
            return refundRef(refund(key, ref, 550_000));
        };
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(call);
            var second = pool.submit(call);
            assertThat(first.get()).startsWith("RF").isEqualTo(second.get());
        }
    }
}

package com.transportation.simulator.payment;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CallbackSignatureTest {

    /** booking-service checks the same example, so the two sides cannot drift apart. */
    @Test
    void matchesTheSharedVector() {
        assertThat(CallbackSignature.sign("test-simulator-secret", "1797390000",
                "{\"eventId\":\"evt-1\",\"result\":\"SUCCEEDED\"}"))
                .isEqualTo("1e3f2fde0960512e27ebc0a259e460e7e2e8ae4e08441a4f8c689df960c9e883");
    }
}

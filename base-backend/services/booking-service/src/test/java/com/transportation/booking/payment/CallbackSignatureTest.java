package com.transportation.booking.payment;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.payment.domain.CallbackSignature;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class CallbackSignatureTest {

    private static final String SECRET = "test-simulator-secret";
    private static final String BODY = "{\"eventId\":\"evt-1\",\"result\":\"SUCCEEDED\"}";

    /** The simulator checks the same example, so the two sides cannot drift apart. */
    private static final String SIGNATURE = "1e3f2fde0960512e27ebc0a259e460e7e2e8ae4e08441a4f8c689df960c9e883";
    private static final Instant SENT = Instant.ofEpochSecond(1797390000);

    private static boolean valid(String timestamp, String body, String signature, Instant now) {
        return CallbackSignature.isValid(SECRET, timestamp, body, signature, now);
    }

    @Test
    void matchesTheSharedVector() {
        assertThat(CallbackSignature.sign(SECRET, "1797390000", BODY)).isEqualTo(SIGNATURE);
        assertThat(valid("1797390000", BODY, SIGNATURE, SENT)).isTrue();
    }

    @Test
    void acceptsFiveMinutesOfDifferenceAndNoMore() {
        assertThat(valid("1797390000", BODY, SIGNATURE, SENT.plusSeconds(300))).isTrue();
        assertThat(valid("1797390000", BODY, SIGNATURE, SENT.minusSeconds(300))).isTrue();
        assertThat(valid("1797390000", BODY, SIGNATURE, SENT.plusSeconds(301))).isFalse();
        assertThat(valid("1797390000", BODY, SIGNATURE, SENT.minusSeconds(301))).isFalse();
    }

    @Test
    void refusesAnythingChangedOrMissing() {
        assertThat(valid("1797390000", BODY.replace("SUCCEEDED", "SUCCEEDEE"), SIGNATURE, SENT)).isFalse();
        assertThat(valid("1797390001", BODY, SIGNATURE, SENT)).isFalse();
        assertThat(valid("1797390000", BODY, "", SENT)).isFalse();
        assertThat(valid("1797390000", BODY, null, SENT)).isFalse();
        assertThat(valid(null, BODY, SIGNATURE, SENT)).isFalse();
        assertThat(valid("soon", BODY, SIGNATURE, SENT)).isFalse();
        assertThat(valid("9223372036854775807", BODY, SIGNATURE, SENT)).isFalse();
    }
}

package com.transportation.booking.payment.api;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.common.error.ErrorCodes;
import com.transportation.booking.payment.PaymentErrorCodes;
import com.transportation.booking.payment.domain.CallbackSignature;
import com.transportation.booking.payment.domain.PaymentCallback;
import com.transportation.booking.payment.domain.PaymentCallbackService;
import com.transportation.booking.payment.infra.PaymentProperties;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Receives payment results (design §8.7). Public, but signed: 200 also for a repeated report, 4xx when the
 * gateway should give up, 5xx when it should try again.
 */
@RestController
public class PaymentCallbackController {

    private static final Logger log = LoggerFactory.getLogger(PaymentCallbackController.class);

    private final PaymentCallbackService callbacks;
    private final PaymentProperties properties;
    private final JsonMapper json;
    private final Clock clock;

    public PaymentCallbackController(PaymentCallbackService callbacks, PaymentProperties properties, JsonMapper json,
            Clock clock) {
        this.callbacks = callbacks;
        this.properties = properties;
        this.json = json;
        this.clock = clock;
    }

    /** Takes the raw body: the signature covers exactly the bytes that were sent. */
    @PostMapping("/api/payment-callbacks/simulator")
    void receive(@RequestBody byte[] rawBody,
            @RequestHeader(name = "X-Simulator-Timestamp", required = false) String timestamp,
            @RequestHeader(name = "X-Simulator-Signature", required = false) String signature) {
        String body = new String(rawBody, StandardCharsets.UTF_8);
        if (!CallbackSignature.isValid(properties.secret(), timestamp, body, signature, clock.instant())) {
            log.warn("Refused a payment callback without a valid signature");
            throw new ApiException(HttpStatus.UNAUTHORIZED, PaymentErrorCodes.INVALID_CALLBACK_SIGNATURE,
                    "The callback signature is missing, wrong or too old.");
        }
        callbacks.handle(parse(body), body);
    }

    private PaymentCallback parse(String body) {
        PaymentCallback callback = null;
        try {
            callback = json.readValue(body, PaymentCallback.class);
        } catch (JacksonException e) {
            log.warn("Refused an unreadable payment callback", e);
        }
        if (callback == null || !callback.isComplete()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, ErrorCodes.MALFORMED_REQUEST,
                    "Request body is malformed or unreadable.");
        }
        return callback;
    }
}

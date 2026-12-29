package com.transportation.booking.payment.domain;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** HMAC-SHA256 over timestamp + "." + body, in lowercase hex (design §12.5). */
public final class CallbackSignature {

    private static final String ALGORITHM = "HmacSHA256";

    /** An older callback may be a recorded one, sent again. */
    private static final Duration MAX_AGE = Duration.ofMinutes(5);

    private CallbackSignature() {
    }

    public static String sign(String secret, String timestamp, String body) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), ALGORITHM));
            return HexFormat.of().formatHex(mac.doFinal((timestamp + "." + body).getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The timestamp is in Unix seconds. Signatures are compared in constant time. */
    public static boolean isValid(String secret, String timestamp, String body, String signature, Instant now) {
        if (timestamp == null || signature == null || !isRecent(timestamp, now)) {
            return false;
        }
        return MessageDigest.isEqual(sign(secret, timestamp, body).getBytes(StandardCharsets.UTF_8),
                signature.getBytes(StandardCharsets.UTF_8));
    }

    private static boolean isRecent(String timestamp, Instant now) {
        try {
            Instant sent = Instant.ofEpochSecond(Long.parseLong(timestamp));
            return Duration.between(sent, now).abs().compareTo(MAX_AGE) <= 0;
        } catch (NumberFormatException | DateTimeException e) {
            return false;
        }
    }
}

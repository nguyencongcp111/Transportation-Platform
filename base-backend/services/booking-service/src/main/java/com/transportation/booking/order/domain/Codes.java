package com.transportation.booking.order.domain;

import java.security.SecureRandom;

/** Codes people read out or type: random, without characters that look alike (0/O, 1/I/L). */
public final class Codes {

    private static final String ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    private static final SecureRandom RANDOM = new SecureRandom();

    private Codes() {
    }

    public static String booking() {
        return "TP" + random(8);
    }

    public static String ticket() {
        return "VE" + random(10);
    }

    private static String random(int length) {
        return RANDOM.ints(length, 0, ALPHABET.length()).map(ALPHABET::charAt)
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString();
    }
}

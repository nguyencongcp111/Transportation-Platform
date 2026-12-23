package com.transportation.transport.fleet.domain;

import java.text.Normalizer;
import java.util.Locale;

/** Seat names a provider types: 1-10 letters, digits, spaces, dots or hyphens, starting and ending with a letter or digit. */
public final class SeatCodes {

    public static final String PATTERN = "^[\\p{L}\\p{N}](?:[\\p{L}\\p{N} .-]{0,8}[\\p{L}\\p{N}])?$";

    private SeatCodes() {
    }

    /** The name as stored; null stays null so that bean validation reports it. */
    public static String clean(String code) {
        return code == null ? null
                : Normalizer.normalize(code, Normalizer.Form.NFC).strip().replaceAll("\\s+", " ");
    }

    /** Two seats of a layout may not share this key. */
    public static String key(String code) {
        return clean(code).toLowerCase(Locale.ROOT);
    }
}

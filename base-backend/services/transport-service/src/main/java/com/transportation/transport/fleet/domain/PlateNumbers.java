package com.transportation.transport.fleet.domain;

import java.util.Locale;
import java.util.regex.Pattern;

/** Vietnamese licence plates compared after normalisation (plan R3): "30a-123.45" and "30A 12345" are the same. */
public final class PlateNumbers {

    private static final Pattern NORMALIZED = Pattern.compile("^[0-9]{2}[A-Z]{1,2}[0-9]{4,6}$");
    private static final Pattern SEPARATORS = Pattern.compile("[\\s.\\-]");

    private PlateNumbers() {
    }

    /** Upper case without spaces, dots and dashes; throws IllegalArgumentException when not a plate. */
    public static String normalize(String raw) {
        String value = raw == null ? "" : SEPARATORS.matcher(raw.trim().toUpperCase(Locale.ROOT)).replaceAll("");
        if (!NORMALIZED.matcher(value).matches()) {
            throw new IllegalArgumentException("Not a licence plate: " + raw);
        }
        return value;
    }

    public static boolean isValid(String raw) {
        try {
            normalize(raw);
            return true;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}

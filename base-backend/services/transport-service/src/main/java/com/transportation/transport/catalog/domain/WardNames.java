package com.transportation.transport.catalog.domain;

import com.transportation.transport.common.text.TextNormalizer;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/** Compares ward names however they are written: "P. Hoàng Mai", "Phường Hoàng Mai" and "hoang mai" are one ward. */
public final class WardNames {

    /** Matched without accents, so a misspelt "Phuờng" is still a prefix. */
    private static final Pattern PREFIX =
            Pattern.compile("^(?:(?:phuong|xa|thi tran|dac khu)\\s+|(?:p|x|tt)(?:\\.\\s*|\\s+))");

    /** Words that look like a prefix only without their accents: "Phương Liệt", "Xà Phiên". */
    private static final Pattern NAME = Pattern.compile("^(?:phương|x[àáảạ])\\s");

    private WardNames() {
    }

    public static String key(String ward) {
        String text = Normalizer.normalize(ward, Normalizer.Form.NFC).strip().toLowerCase(Locale.ROOT);
        String plain = TextNormalizer.normalize(text);
        return NAME.matcher(text).find() ? plain : PREFIX.matcher(plain).replaceFirst("");
    }
}

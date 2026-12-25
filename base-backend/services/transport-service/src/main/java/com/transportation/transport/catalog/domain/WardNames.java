package com.transportation.transport.catalog.domain;

import com.transportation.transport.common.text.TextNormalizer;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/** Compares ward names however they are written: "P. Hoàng Mai", "Phường Hoàng Mai" and "hoang mai" are one ward. */
public final class WardNames {

    /** Matched before accents are removed: "Phương Liệt" is a name, only "Phường" (or a plain "phuong") is a prefix. */
    private static final Pattern PREFIX = Pattern.compile("^(?:(?:phường|phuong|xã|xa|thị\\s+trấn|thi\\s+tran"
            + "|đặc\\s+khu|dac\\s+khu)\\s+|(?:p|x|tt)(?:\\.\\s*|\\s+))");

    private WardNames() {
    }

    public static String key(String ward) {
        String text = Normalizer.normalize(ward, Normalizer.Form.NFC).strip().toLowerCase(Locale.ROOT);
        return TextNormalizer.normalize(PREFIX.matcher(text).replaceFirst(""));
    }
}

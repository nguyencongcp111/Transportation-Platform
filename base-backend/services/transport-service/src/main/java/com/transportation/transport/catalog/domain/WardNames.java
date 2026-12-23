package com.transportation.transport.catalog.domain;

import com.transportation.transport.common.text.TextNormalizer;
import java.util.regex.Pattern;

/** Compares ward names however they are written: "P. Hoàng Mai", "Phường Hoàng Mai" and "hoang mai" are one ward. */
public final class WardNames {

    private static final Pattern PREFIX =
            Pattern.compile("^(?:(?:phuong|xa|thi tran|dac khu)\\s+|(?:p|x|tt)(?:\\.\\s*|\\s+))");

    private WardNames() {
    }

    public static String key(String ward) {
        return PREFIX.matcher(TextNormalizer.normalize(ward)).replaceFirst("");
    }
}

package com.transportation.transport.provider;

import java.util.concurrent.ThreadLocalRandom;

/** JSON bodies for the provider application API, shared by several tests. */
final class ProviderRequests {

    private ProviderRequests() {
    }

    /** A fresh 10-digit tax code, so tests sharing one database never collide by accident. */
    static String taxCode() {
        return String.valueOf(ThreadLocalRandom.current().nextLong(1_000_000_000L, 10_000_000_000L));
    }

    static String application(String name, String taxCode) {
        return """
                {"name":"%s","taxCode":"%s","address":"Số 1 Giải Phóng, Hà Nội","phone":"0912345678",
                 "email":"lienhe@hoanglong.vn"}""".formatted(name, taxCode);
    }
}

package com.transportation.transport.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.catalog.domain.WardNames;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class WardNamesTest {

    @ParameterizedTest
    @ValueSource(strings = {"P. Hoàng Mai", "p.hoàng mai", "Phường Hoàng Mai", "P Hoàng Mai", " hoang  mai "})
    void sameWard(String text) {
        assertThat(WardNames.key(text)).isEqualTo("hoang mai");
    }

    @Test
    void nameStartingWithPIsKept() {
        assertThat(WardNames.key("Phú Lương")).isEqualTo("phu luong");
    }

    @Test
    void communeAndTown() {
        assertThat(WardNames.key("Xã Ba Vì")).isEqualTo("ba vi");
        assertThat(WardNames.key("Thị trấn Sa Pa")).isEqualTo("sa pa");
    }
}

package com.transportation.transport.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.catalog.domain.WardNames;
import java.text.Normalizer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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

    @ParameterizedTest
    @CsvSource({"Phương Liệt,phuong liet", "Phường Phương Liệt,phuong liet", "P. Phương Mai,phuong mai",
            "Xà Phiên,xa phien", "Xã Xà Phiên,xa phien", "Phuong Hoang Mai,hoang mai", "XÃ BA VÌ,ba vi"})
    void onlyTheRealPrefixIsRemoved(String ward, String key) {
        assertThat(WardNames.key(ward)).isEqualTo(key);
    }

    /** Wards are typed by hand, so a misplaced accent must not create a second stop. */
    @ParameterizedTest
    @CsvSource({"Phuờng Hoàng Mai,hoang mai", "Phưòng Hoàng Mai,hoang mai", "Thi trấn Sa Pa,sa pa",
            "Đăc khu Phú Quốc,phu quoc", "PHƯƠNG LIỆT,phuong liet"})
    void misspeltPrefixIsStillAPrefix(String ward, String key) {
        assertThat(WardNames.key(ward)).isEqualTo(key);
    }

    @Test
    void decomposedAccentsGiveTheSameKey() {
        assertThat(WardNames.key(Normalizer.normalize("Phường Hoàng Mai", Normalizer.Form.NFD))).isEqualTo("hoang mai");
    }
}

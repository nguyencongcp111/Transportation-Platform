package com.transportation.transport.fleet;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.fleet.domain.SeatCodes;
import java.text.Normalizer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SeatCodesTest {

    @ParameterizedTest
    @ValueSource(strings = {"A01", "Ghế 1", "B.2-3", "1", "  VIP   06 "})
    void valid(String text) {
        assertThat(SeatCodes.clean(text)).matches(SeatCodes.PATTERN);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "  ", "VIP 0000001", "-A1", "A,1", "A1."})
    void invalid(String text) {
        assertThat(SeatCodes.clean(text)).doesNotMatch(SeatCodes.PATTERN);
    }

    @Test
    void cleanCollapsesSpacesAndComposesAccents() {
        assertThat(SeatCodes.clean("  VIP   06 ")).isEqualTo("VIP 06");
        assertThat(SeatCodes.clean(Normalizer.normalize("Ghế 1", Normalizer.Form.NFD))).isEqualTo("Ghế 1");
        assertThat(SeatCodes.clean(null)).isNull();
    }

    @Test
    void keyIgnoresCase() {
        assertThat(SeatCodes.key("VIP 1")).isEqualTo(SeatCodes.key("vip 1"));
    }
}

package com.transportation.transport.fleet;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.fleet.domain.SeatLayoutTemplate;
import com.transportation.transport.fleet.domain.SeatLayoutTemplate.TemplateSeat;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Plan C10. */
class SeatLayoutTemplateTest {

    static TemplateSeat seat(SeatLayoutTemplate template, String code) {
        return template.seats().stream().filter(s -> s.seatCode().equals(code)).findFirst().orElseThrow();
    }

    @Test
    void sleeperHasTwoDecks() {
        SeatLayoutTemplate t = SeatLayoutTemplate.SLEEPER_36;
        assertThat(t.seatCount()).isEqualTo(36);
        assertThat(t.seats()).hasSize(36);
        assertThat(seat(t, "A01")).isEqualTo(new TemplateSeat("A01", 1, 1, 1));
        assertThat(seat(t, "A18")).isEqualTo(new TemplateSeat("A18", 1, 6, 3));
        assertThat(seat(t, "B01")).isEqualTo(new TemplateSeat("B01", 2, 1, 1));
    }

    @Test
    void seaterNumbersRowByRow() {
        assertThat(seat(SeatLayoutTemplate.SEATER_28, "S05")).isEqualTo(new TemplateSeat("S05", 1, 2, 1));
        assertThat(SeatLayoutTemplate.SEATER_28.seatCount()).isEqualTo(28);
    }

    @Test
    void limousineCodes() {
        assertThat(SeatLayoutTemplate.LIMOUSINE_9.seats().stream().map(TemplateSeat::seatCode).toList())
                .containsExactly("L01", "L02", "L03", "L04", "L05", "L06", "L07", "L08", "L09");
    }

    @Test
    void codesAreUniqueInEveryTemplate() {
        for (SeatLayoutTemplate t : SeatLayoutTemplate.values()) {
            List<String> codes = t.seats().stream().map(TemplateSeat::seatCode).toList();
            assertThat(codes).doesNotHaveDuplicates();
        }
    }
}

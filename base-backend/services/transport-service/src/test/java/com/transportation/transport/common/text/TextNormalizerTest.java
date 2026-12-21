package com.transportation.transport.common.text;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TextNormalizerTest {

    @Test
    void removesDiacriticsAndCase() {
        assertThat(TextNormalizer.normalize("  Bến xe  Mỹ Đình ")).isEqualTo("ben xe my dinh");
        assertThat(TextNormalizer.normalize("ĐÀ NẴNG")).isEqualTo("da nang");
        assertThat(TextNormalizer.normalize("Thanh Hoá")).isEqualTo("thanh hoa");
    }
}

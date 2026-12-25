package com.transportation.transport.common.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class PageResponseTest {

    @Test
    void pageFarBeyondTheEndIsEmpty() {
        PageResponse<Integer> page = PageResponse.of(List.of(1, 2, 3), Integer.MAX_VALUE, 100);
        assertThat(page.content()).isEmpty();
        assertThat(page.totalElements()).isEqualTo(3);
        assertThat(page.last()).isTrue();
    }
}

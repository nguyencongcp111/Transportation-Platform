package com.transportation.transport.fleet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.transportation.transport.fleet.domain.PlateNumbers;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Plan C11: same rule as ride-service. */
class PlateNumbersTest {

    @ParameterizedTest
    @CsvSource({"29b-123.45,29B12345", "' 51F 678.90 ',51F67890", "30LD-12345,30LD12345"})
    void normalizes(String raw, String expected) {
        assertThat(PlateNumbers.normalize(raw)).isEqualTo(expected);
    }

    @ParameterizedTest
    @ValueSource(strings = {"ABC", "", "3A12345"})
    void rejectsInvalid(String raw) {
        assertThatThrownBy(() -> PlateNumbers.normalize(raw)).isInstanceOf(IllegalArgumentException.class);
    }
}

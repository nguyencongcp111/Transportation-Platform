package com.transportation.ride.driver;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.transportation.ride.driver.domain.PlateNumbers;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class PlateNumbersTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"30a-123.45|30A12345", " 51F 678.90 |51F67890", "30LD-12345|30LD12345"})
    void normalizes(String raw, String expected) {
        assertThat(PlateNumbers.normalize(raw)).isEqualTo(expected);
    }

    @ParameterizedTest
    @ValueSource(strings = {"ABC", "3A12345", "", "30A-123"})
    void rejectsInvalidPlates(String raw) {
        assertThatThrownBy(() -> PlateNumbers.normalize(raw)).isInstanceOf(IllegalArgumentException.class);
    }
}

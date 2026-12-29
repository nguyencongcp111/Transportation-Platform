package com.transportation.simulator.payment;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class SimulatorPropertiesTest {

    @EnableConfigurationProperties(SimulatorProperties.class)
    static class OnlyProperties {
    }

    @Test
    void nothingStartsWithoutTheSecret() {
        new ApplicationContextRunner().withUserConfiguration(OnlyProperties.class)
                .withPropertyValues("simulator.secret=")
                .run(context -> assertThat(context).getFailure().rootCause()
                        .hasMessageContaining("PAYMENT_SIMULATOR_SECRET"));
    }
}

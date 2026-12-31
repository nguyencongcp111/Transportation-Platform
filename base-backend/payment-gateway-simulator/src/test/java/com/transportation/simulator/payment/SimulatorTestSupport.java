package com.transportation.simulator.payment;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.jayway.jsonpath.JsonPath;
import com.transportation.simulator.MutableClock;
import com.transportation.simulator.StubMerchant;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(SimulatorTestSupport.Beans.class)
abstract class SimulatorTestSupport {

    @TestConfiguration(proxyBeanMethods = false)
    static class Beans {

        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock();
        }

        @Bean
        StubMerchant merchant() {
            return new StubMerchant();
        }
    }

    static final Instant DEADLINE = MutableClock.START.plusSeconds(540);

    @Autowired
    MockMvc mvc;

    @Autowired
    MutableClock clock;

    @Autowired
    StubMerchant merchant;

    @Autowired
    SimulatedPayments payments;

    /** Payments of earlier tests stay in memory, so tests look only at callbacks of their own transaction. */
    @BeforeEach
    void startClean() {
        clock.reset();
        merchant.reset();
    }

    ResultActions create(UUID paymentId, Instant deadline, String callbackUrl) throws Exception {
        return mvc.perform(post("/simulator/payments").contentType(APPLICATION_JSON).content("""
                {"paymentId":"%s","amount":550000,"description":"TPABC23456","deadline":"%s","callbackUrl":"%s"}"""
                .formatted(paymentId, deadline, callbackUrl)));
    }

    /** Creates a payment and returns its gatewayTransactionRef. */
    String created(UUID paymentId) throws Exception {
        return ref(create(paymentId, DEADLINE, merchant.url()));
    }

    static String ref(ResultActions created) throws Exception {
        return JsonPath.read(created.andReturn().getResponse().getContentAsString(), "$.gatewayTransactionRef");
    }

    ResultActions view(String ref) throws Exception {
        return mvc.perform(get("/api/simulator/payments/{ref}", ref));
    }

    ResultActions decide(String ref, String body) throws Exception {
        return mvc.perform(post("/api/simulator/payments/{ref}/result", ref).contentType(APPLICATION_JSON)
                .content(body));
    }
}

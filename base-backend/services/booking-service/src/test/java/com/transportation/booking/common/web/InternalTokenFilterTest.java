package com.transportation.booking.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class InternalTokenFilterTest {

    final InternalTokenFilter filter = new InternalTokenFilter("secret-token");

    boolean passes(String token) throws Exception {
        var request = new MockHttpServletRequest("POST", "/internal/inventory/availability/batch");
        request.setServletPath("/internal/inventory/availability/batch");
        if (token != null) {
            request.addHeader("X-Internal-Token", token);
        }
        var response = new MockHttpServletResponse();
        AtomicBoolean reached = new AtomicBoolean();
        filter.doFilter(request, response, (rq, rs) -> reached.set(true));
        if (!reached.get()) {
            assertThat(response.getStatus()).isEqualTo(401);
            assertThat(response.getContentType()).startsWith("application/problem+json");
            assertThat(response.getContentAsString()).contains("\"code\":\"UNAUTHORIZED\"");
        }
        return reached.get();
    }

    @Test
    void rejectsMissingAndWrongToken() throws Exception {
        assertThat(passes(null)).isFalse();
        assertThat(passes("wrong")).isFalse();
        assertThat(passes("secret-token")).isTrue();
    }

    @Test
    void ignoresNonInternalPaths() throws Exception {
        var request = new MockHttpServletRequest("GET", "/actuator/health");
        request.setServletPath("/actuator/health");
        AtomicBoolean reached = new AtomicBoolean();
        filter.doFilter(request, new MockHttpServletResponse(), (rq, rs) -> reached.set(true));
        assertThat(reached).isTrue();
    }
}

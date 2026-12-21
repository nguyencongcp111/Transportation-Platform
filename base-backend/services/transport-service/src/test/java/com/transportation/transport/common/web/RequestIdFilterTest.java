package com.transportation.transport.common.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.servlet.ServletException;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RequestIdFilterTest {

    static final Pattern UUID_RE = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

    final RequestIdFilter filter = new RequestIdFilter();

    String run(String incoming, AtomicReference<String> seenInMdc) throws Exception {
        var req = new MockHttpServletRequest("GET", "/x");
        if (incoming != null) {
            req.addHeader("X-Request-Id", incoming);
        }
        var res = new MockHttpServletResponse();
        filter.doFilter(req, res, (rq, rs) -> seenInMdc.set(MDC.get("requestId")));
        return res.getHeader("X-Request-Id");
    }

    @Test
    void generatesUuidWhenMissing() throws Exception {
        var seen = new AtomicReference<String>();
        String id = run(null, seen);
        assertThat(id).matches(UUID_RE);
        assertThat(seen.get()).isEqualTo(id);
    }

    @Test
    void keepsValidIncomingId() throws Exception {
        var seen = new AtomicReference<String>();
        assertThat(run("abc-123.X_y", seen)).isEqualTo("abc-123.X_y");
        assertThat(seen.get()).isEqualTo("abc-123.X_y");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "bad value", "line\nbreak", "<script>"})
    void replacesInvalidId(String bad) throws Exception {
        assertThat(run(bad, new AtomicReference<>())).matches(UUID_RE);
    }

    @Test
    void replacesTooLongId() throws Exception {
        assertThat(run("a".repeat(65), new AtomicReference<>())).matches(UUID_RE);
        assertThat(run("a".repeat(10_000), new AtomicReference<>())).matches(UUID_RE);
    }

    @Test
    void clearsMdcAfterRequest() throws Exception {
        run("abc", new AtomicReference<>());
        assertThat(MDC.get("requestId")).isNull();
    }

    @Test
    void clearsMdcAfterRequestEvenWhenChainThrows() {
        var req = new MockHttpServletRequest("GET", "/x");
        var res = new MockHttpServletResponse();
        assertThatThrownBy(() -> filter.doFilter(req, res, (rq, rs) -> {
            throw new ServletException("boom");
        })).isInstanceOf(ServletException.class);
        assertThat(MDC.get("requestId")).isNull();
    }
}

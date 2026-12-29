package com.transportation.booking.order;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.support.Together;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.mock.web.MockHttpServletResponse;

class BookingConcurrencyTest extends BookingTestSupport {

    private final UUID customer = UUID.randomUUID();

    private List<MockHttpServletResponse> twice(UUID trip, UUID firstKey, UUID secondKey) throws Exception {
        UUID hold = held(customer, trip, "A01", "A02");
        return Together.<MockHttpServletResponse>run(List.of(
                        () -> create(customer, trip, hold, firstKey, "A01", "A02").andReturn().getResponse(),
                        () -> create(customer, trip, hold, secondKey, "A01", "A02").andReturn().getResponse()))
                .stream().map(MockHttpServletResponse.class::cast).toList();
    }

    private int bookings() {
        return jdbc.queryForObject("select count(*) from booking where user_id = ?", Integer.class, customer);
    }

    @RepeatedTest(20)
    void doubleClickMakesOneBooking() throws Exception {
        UUID key = UUID.randomUUID();
        assertThat(twice(openTrip(), key, key)).extracting(MockHttpServletResponse::getStatus)
                .containsExactlyInAnyOrder(201, 200);
        assertThat(bookings()).isEqualTo(1);
    }

    @RepeatedTest(20)
    void twoTabsMakeOneBooking() throws Exception {
        assertThat(twice(openTrip(), UUID.randomUUID(), UUID.randomUUID()))
                .extracting(MockHttpServletResponse::getStatus).containsExactlyInAnyOrder(201, 409);
        assertThat(bookings()).isEqualTo(1);
    }
}

package com.transportation.booking.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.transportation.booking.support.Together;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import javax.sql.DataSource;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpServletResponse;

class BookingConcurrencyTest extends BookingTestSupport {

    private final UUID customer = UUID.randomUUID();

    @Autowired
    private DataSource dataSource;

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

    /** Like every other change to seats (design §9.1); otherwise it can deadlock with someone holding them. */
    @Test
    void locksTheSeatsInIdOrder() throws Exception {
        UUID trip;
        List<String> before;
        do { // A01 comes first on the map, so take a seat whose id comes before A01's
            trip = openTrip();
            before = jdbc.queryForList("select seat_code from trip_seat where trip_id = ? and id < ? order by id",
                    String.class, trip, seatId(trip, "A01"));
        } while (before.isEmpty());
        UUID tripId = trip;
        String lowest = before.getFirst();
        UUID hold = held(customer, tripId, "A01", lowest);
        try (Connection other = dataSource.getConnection(); var pool = Executors.newSingleThreadExecutor()) {
            other.setAutoCommit(false);
            lock(other, seatId(tripId, lowest));
            Future<Integer> creating = pool.submit(() -> create(customer, tripId, hold, UUID.randomUUID(), "A01",
                    lowest).andReturn().getResponse().getStatus());
            try {
                await().until(() -> jdbc.queryForObject("select count(*) from pg_stat_activity"
                        + " where wait_event_type = 'Lock'", Integer.class) > 0);
                lock(other, seatId(tripId, "A01")); // free, as the booking still waits for the lower id
            } finally {
                other.rollback();
            }
            assertThat(creating.get()).isEqualTo(201);
        }
    }

    private static void lock(Connection connection, UUID seatId) throws SQLException {
        try (var select = connection.prepareStatement("select 1 from trip_seat where id = ? for update nowait")) {
            select.setObject(1, seatId);
            select.execute();
        }
    }
}

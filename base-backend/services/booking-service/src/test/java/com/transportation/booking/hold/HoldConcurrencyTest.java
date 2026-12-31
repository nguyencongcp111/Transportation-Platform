package com.transportation.booking.hold;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.hold.api.HoldResponse;
import com.transportation.booking.hold.domain.HoldExpiryService;
import com.transportation.booking.hold.domain.HoldService;
import com.transportation.booking.inventory.SeatHolds;
import com.transportation.booking.support.Together;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;

/** Real transactions on two threads that start together; every repetition uses a fresh trip. */
class HoldConcurrencyTest extends HoldTestSupport {

    @Autowired
    HoldService holds;

    @Autowired
    HoldExpiryService expiry;

    private static List<Object> together(List<Callable<HoldResponse>> calls) throws Exception {
        return Together.run(calls);
    }

    private static HoldResponse onlyWinner(List<Object> results) {
        assertThat(results).filteredOn(r -> r instanceof HoldResponse).hasSize(1);
        assertThat(results).filteredOn(r -> !(r instanceof HoldResponse)).allSatisfy(r ->
                assertThat(r).isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.code()).isEqualTo("SEAT_UNAVAILABLE")));
        return (HoldResponse) results.stream().filter(HoldResponse.class::isInstance).findFirst().orElseThrow();
    }

    @RepeatedTest(20)
    void twoCustomersSameSeatOnlyOneWins() throws Exception {
        UUID trip = openTrip();
        List<UUID> seat = seatIds(trip, "A01");
        HoldResponse winner = onlyWinner(together(List.of(
                () -> holds.hold(UUID.randomUUID(), trip, seat),
                () -> holds.hold(UUID.randomUUID(), trip, seat))));
        assertThat(seatHold(trip, "A01")).isEqualTo(winner.holdId());
    }

    /** The seat of a hold that just ended is free at once, while the expiry job tidies up the same hold. */
    @RepeatedTest(20)
    void aSeatWhoseHoldEndedGoesToOnePerson() throws Exception {
        UUID trip = openTrip();
        UUID ended = SeatHolds.hold(jdbc, trip, NOW, "ACTIVE", "A01");
        List<UUID> seat = seatIds(trip, "A01");
        List<Object> results = Together.<Object>run(List.of(
                () -> holds.hold(UUID.randomUUID(), trip, seat),
                () -> holds.hold(UUID.randomUUID(), trip, seat),
                () -> expiry.expireDue(1000)));
        assertThat(results.get(2)).isInstanceOf(Integer.class);
        HoldResponse winner = onlyWinner(results.subList(0, 2));
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
        assertThat(seatHold(trip, "A01")).isEqualTo(winner.holdId());
        expiry.expireDue(1000);
        assertThat(holdStatus(ended)).isEqualTo("EXPIRED");
        assertThat(seatHold(trip, "A01")).as("the job leaves the new hold alone").isEqualTo(winner.holdId());
    }

    @RepeatedTest(20)
    void overlappingSetsInReverseOrderNeverDeadlock() throws Exception {
        UUID trip = openTrip();
        HoldResponse winner = onlyWinner(together(List.of(
                () -> holds.hold(UUID.randomUUID(), trip, seatIds(trip, "A01", "A02", "A03")),
                () -> holds.hold(UUID.randomUUID(), trip, seatIds(trip, "A03", "A02", "A01")))));
        for (String code : List.of("A01", "A02", "A03")) {
            assertThat(seatHold(trip, code)).isEqualTo(winner.holdId());
        }
    }

    /** One replaces A01 by A02 while the other wants both: each may win or lose, but never deadlock. */
    @RepeatedTest(20)
    void replacingAHoldNeverDeadlocksWithSomeoneWantingBothSeats() throws Exception {
        UUID trip = openTrip();
        UUID owner = UUID.randomUUID();
        UUID rival = UUID.randomUUID();
        holds.hold(owner, trip, seatIds(trip, "A01"));
        List<Object> results = together(List.of(
                () -> holds.hold(owner, trip, seatIds(trip, "A02")),
                () -> holds.hold(rival, trip, seatIds(trip, "A02", "A01"))));
        onlyWinner(results);
        assertThat(results.get(0)).isInstanceOf(HoldResponse.class);
    }

    /** Double click or two tabs: both succeed one after the other, and one hold stays. */
    @RepeatedTest(20)
    void sameCustomerTwiceLeavesOneHold() throws Exception {
        UUID trip = openTrip();
        UUID customer = UUID.randomUUID();
        List<Object> results = together(List.of(
                () -> holds.hold(customer, trip, seatIds(trip, "A01")),
                () -> holds.hold(customer, trip, seatIds(trip, "A02"))));
        assertThat(results).allSatisfy(r -> assertThat(r).isInstanceOf(HoldResponse.class));
        assertThat(activeHolds(customer, trip)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from trip_seat where trip_id = ? and status = 'HELD'",
                Integer.class, trip)).isEqualTo(1);
    }
}

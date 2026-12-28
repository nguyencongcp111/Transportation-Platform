package com.transportation.booking.hold;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.hold.api.HoldResponse;
import com.transportation.booking.hold.domain.HoldService;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;

/** Real transactions on two threads that start together; every repetition uses a fresh trip. */
class HoldConcurrencyTest extends HoldTestSupport {

    @Autowired
    HoldService holds;

    /** Each result is a HoldResponse or the exception the call threw. */
    private static List<Object> together(List<Callable<HoldResponse>> calls) throws Exception {
        CyclicBarrier start = new CyclicBarrier(calls.size());
        try (ExecutorService pool = Executors.newFixedThreadPool(calls.size())) {
            List<Future<Object>> futures = new ArrayList<>();
            for (Callable<HoldResponse> call : calls) {
                futures.add(pool.submit(() -> {
                    start.await();
                    try {
                        return (Object) call.call();
                    } catch (Exception e) {
                        return e;
                    }
                }));
            }
            List<Object> results = new ArrayList<>();
            for (Future<Object> future : futures) {
                results.add(future.get());
            }
            return results;
        }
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

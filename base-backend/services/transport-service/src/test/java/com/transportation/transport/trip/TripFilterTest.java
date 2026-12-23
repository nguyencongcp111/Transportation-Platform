package com.transportation.transport.trip;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.fleet.domain.VehicleCategory;
import com.transportation.transport.trip.api.TripDetailResponse.SeatClassFare;
import com.transportation.transport.trip.api.TripSearchItem;
import com.transportation.transport.trip.api.TripSearchItem.StopRef;
import com.transportation.transport.trip.domain.TripFilter;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class TripFilterTest {

    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    static final UUID PROVIDER = UUID.randomUUID();

    /** Departs 08:00 in Vietnam; seat classes at 250 000 and 400 000. */
    static final TripSearchItem TRIP = new TripSearchItem(UUID.randomUUID(), PROVIDER, "Nhà xe", "Tuyến",
            new StopRef(UUID.randomUUID(), "A"), new StopRef(UUID.randomUUID(), "B"),
            Instant.parse("2026-12-17T01:00:00Z"), Instant.parse("2026-12-17T04:00:00Z"), 180, 250_000,
            "Giường nằm", VehicleCategory.COACH,
            List.of(new SeatClassFare(UUID.randomUUID(), "Thường", null, 250_000),
                    new SeatClassFare(UUID.randomUUID(), "VIP", null, 400_000)), 10, true);

    static boolean matches(TripFilter filter) {
        return filter.matches(TRIP, ZONE);
    }

    static TripFilter price(Long min, Long max) {
        return new TripFilter(Set.of(), null, null, null, min, max);
    }

    static TripFilter time(String from, String to) {
        return new TripFilter(Set.of(), null, from == null ? null : LocalTime.parse(from),
                to == null ? null : LocalTime.parse(to), null, null);
    }

    @Test
    void emptyFilterMatchesEverything() {
        assertThat(matches(price(null, null))).isTrue();
    }

    @Test
    void priceMatchesAnySeatClass() {
        assertThat(matches(price(300_000L, 500_000L))).isTrue();
        assertThat(matches(price(260_000L, 390_000L))).isFalse(); // between the two classes: nothing to buy
        assertThat(matches(price(250_000L, 250_000L))).isTrue();
        assertThat(matches(price(400_001L, null))).isFalse();
        assertThat(matches(price(null, 249_999L))).isFalse();
    }

    @Test
    void timeWindowIsHalfOpenInVietnamTime() {
        assertThat(matches(time("08:00", "12:00"))).isTrue();
        assertThat(matches(time("06:00", "08:00"))).isFalse();
        assertThat(matches(time("06:00", null))).isTrue();
        assertThat(matches(time(null, "08:01"))).isTrue();
    }

    @Test
    void categoryAndProvider() {
        assertThat(matches(new TripFilter(Set.of(PROVIDER), VehicleCategory.COACH, null, null, null, null))).isTrue();
        assertThat(matches(new TripFilter(Set.of(), VehicleCategory.LIMOUSINE, null, null, null, null))).isFalse();
        assertThat(matches(new TripFilter(Set.of(UUID.randomUUID()), null, null, null, null, null))).isFalse();
    }
}

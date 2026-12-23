package com.transportation.transport.support;

import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Builds a small catalog with SQL: one provider, a route A → B → C (offsets 0, 90, 180 min,
 * pickup at A and B, drop-off at B and C), a layout with 3 seats in 2 seat classes, a vehicle and trips.
 */
public final class CatalogFixtures {

    public final UUID providerId = UUID.randomUUID();
    public final UUID stopA;
    public final UUID stopB;
    public final UUID stopC;
    public final UUID routeId = UUID.randomUUID();
    public final UUID classSleeper = UUID.randomUUID();
    public final UUID classVip = UUID.randomUUID();
    public final UUID layoutId = UUID.randomUUID();
    public final UUID vehicleId = UUID.randomUUID();
    public final UUID vehicleTypeId = UUID.randomUUID();
    private final JdbcTemplate jdbc;
    private final String suffix = UUID.randomUUID().toString().substring(0, 6);

    public CatalogFixtures(JdbcTemplate jdbc) {
        this(jdbc, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID());
    }

    private CatalogFixtures(JdbcTemplate jdbc, UUID stopA, UUID stopB, UUID stopC) {
        this.jdbc = jdbc;
        this.stopA = stopA;
        this.stopB = stopB;
        this.stopC = stopC;
    }

    /** Another approved provider running the same stops as {@code other}, with vehicles of {@code category}. */
    public static CatalogFixtures sharingStops(JdbcTemplate jdbc, CatalogFixtures other, String category) {
        CatalogFixtures fixtures = new CatalogFixtures(jdbc, other.stopA, other.stopB, other.stopC);
        fixtures.createProvider("APPROVED", true);
        jdbc.update("update vehicle_type set category = ? where id = ?", category, fixtures.vehicleTypeId);
        return fixtures;
    }

    public CatalogFixtures create(String providerStatus, boolean withPolicy) {
        stop(stopA, "Bến xe Mỹ Đình " + suffix, "ben xe my dinh " + suffix, "Hà Nội");
        stop(stopB, "Bến xe Ninh Bình " + suffix, "ben xe ninh binh " + suffix, "Ninh Bình");
        stop(stopC, "Bến xe phía Bắc Thanh Hoá " + suffix, "ben xe phia bac thanh hoa " + suffix, "Thanh Hoá");
        return createProvider(providerStatus, withPolicy);
    }

    private CatalogFixtures createProvider(String providerStatus, boolean withPolicy) {
        jdbc.update("insert into provider (id, name, status, phone, email, created_at, updated_at)"
                + " values (?, ?, ?, '0900000000', 'p@demo.local', now(), now())", providerId,
                "Nhà xe Test " + suffix, providerStatus);
        if (withPolicy) {
            jdbc.update("insert into cancellation_policy (id, provider_id, rules, created_at, updated_at)"
                    + " values (?, ?, '[{\"hoursBeforeDeparture\":24,\"refundPercent\":90}]'::jsonb, now(), now())",
                    UUID.randomUUID(), providerId);
        }
        jdbc.update("insert into route (id, provider_id, name, status, created_at, updated_at)"
                + " values (?, ?, 'Hà Nội - Thanh Hoá', 'ACTIVE', now(), now())", routeId, providerId);
        routeStop(1, stopA, 0, true, false);
        routeStop(2, stopB, 90, true, true);
        routeStop(3, stopC, 180, false, true);
        jdbc.update("insert into seat_class (id, provider_id, name, amenities, created_at, updated_at)"
                + " values (?, ?, 'Giường nằm', 'Wifi, nước uống', now(), now())", classSleeper, providerId);
        jdbc.update("insert into seat_class (id, provider_id, name, amenities, created_at, updated_at)"
                + " values (?, ?, 'VIP', 'Wifi, chăn', now(), now())", classVip, providerId);
        jdbc.update("insert into vehicle_type (id, provider_id, name, created_at, updated_at)"
                + " values (?, ?, 'Giường nằm 34 chỗ', now(), now())", vehicleTypeId, providerId);
        jdbc.update("insert into vehicle_layout (id, provider_id, name, created_at, updated_at)"
                + " values (?, ?, 'Sơ đồ test', now(), now())", layoutId, providerId);
        seat("A01", 1, 1, 1, classSleeper);
        seat("A02", 1, 1, 2, classSleeper);
        seat("B01", 2, 1, 1, classVip);
        jdbc.update("insert into vehicle (id, provider_id, vehicle_type_id, layout_id, plate, plate_normalized, status,"
                + " created_at, updated_at) values (?, ?, ?, ?, ?, ?, 'ACTIVE', now(), now())", vehicleId, providerId,
                vehicleTypeId, layoutId, "29B-" + suffix, ("29B" + suffix).toUpperCase());
        return this;
    }

    /** A trip departing from stop A at {@code departure}, with fares for both seat classes. */
    public UUID trip(Instant departure, String status) {
        return trip(departure, status, true);
    }

    public UUID trip(Instant departure, String status, boolean withAllFares) {
        UUID tripId = UUID.randomUUID();
        jdbc.update("insert into trip (id, provider_id, route_id, vehicle_id, departure_time, status, created_at, updated_at)"
                + " values (?, ?, ?, ?, ?, ?, now(), now())", tripId, providerId, routeId, vehicleId,
                java.sql.Timestamp.from(departure), status);
        jdbc.update("insert into trip_fare (trip_id, seat_class_id, price) values (?, ?, 250000)", tripId, classSleeper);
        if (withAllFares) {
            jdbc.update("insert into trip_fare (trip_id, seat_class_id, price) values (?, ?, 400000)", tripId, classVip);
        }
        return tripId;
    }

    private void stop(UUID id, String name, String normalized, String province) {
        jdbc.update("insert into stop (id, name, name_normalized, province, address, created_at, updated_at)"
                + " values (?, ?, ?, ?, null, now(), now())", id, name, normalized, province);
    }

    private void routeStop(int seq, UUID stopId, int offset, boolean pickup, boolean dropoff) {
        jdbc.update("insert into route_stop (route_id, stop_seq, stop_id, offset_min, is_pickup, is_dropoff)"
                + " values (?, ?, ?, ?, ?, ?)", routeId, seq, stopId, offset, pickup, dropoff);
    }

    private void seat(String code, int deck, int row, int col, UUID seatClassId) {
        jdbc.update("insert into seat (id, layout_id, seat_code, deck, row_no, col_no, seat_class_id)"
                + " values (?, ?, ?, ?, ?, ?, ?)", UUID.randomUUID(), layoutId, code, deck, row, col, seatClassId);
    }
}

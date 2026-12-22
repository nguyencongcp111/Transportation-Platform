package com.transportation.transport.support;

import java.time.Duration;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * An approved provider with staff, a cancellation policy, a 180-minute route (stops A, B, C), and a vehicle with
 * two seat classes; {@code bearer} is its manager's token.
 */
public final class ProviderTripFixtures {

    public static final Duration ROUTE_DURATION = Duration.ofMinutes(180);

    public final CatalogFixtures catalog;
    public final String bearer;
    private final JdbcTemplate jdbc;

    public ProviderTripFixtures(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
        UUID userId = UUID.randomUUID();
        jdbc.update("insert into provider_staff (provider_id, user_id, position) values (?, ?, 'MANAGER')",
                catalog.providerId, userId);
        this.bearer = TestTokens.bearer(userId, "provider");
    }

    /** Another ACTIVE vehicle of the same provider with the same type and layout. */
    public UUID secondVehicle() {
        UUID id = UUID.randomUUID();
        String plate = "30B" + id.toString().substring(0, 6).toUpperCase();
        jdbc.update("insert into vehicle (id, provider_id, vehicle_type_id, layout_id, plate, plate_normalized, status,"
                + " created_at, updated_at) values (?, ?, ?, ?, ?, ?, 'ACTIVE', now(), now())", id, catalog.providerId,
                catalog.vehicleTypeId, catalog.layoutId, plate, plate);
        return id;
    }

    public String fares() {
        return "[{\"seatClassId\":\"%s\",\"price\":250000},{\"seatClassId\":\"%s\",\"price\":400000}]"
                .formatted(catalog.classSleeper, catalog.classVip);
    }

    public String tripJson(String date, String time) {
        return tripJson(catalog.routeId, catalog.vehicleId, date, time, fares());
    }

    public static String tripJson(UUID route, UUID vehicle, String date, String time, String fares) {
        return """
                {"routeId":"%s","vehicleId":"%s","departureDate":"%s","departureTime":"%s","fares":%s}"""
                .formatted(route, vehicle, date, time, fares);
    }
}

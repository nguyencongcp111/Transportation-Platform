package com.transportation.transport.trip.management;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderTripFixtures;
import com.transportation.transport.support.Race;
import com.transportation.transport.support.TestJwtConfig;
import java.sql.Timestamp;
import java.util.List;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Task 18: single trips, fares and vehicle overlap (plan T1-T4, T6, T7). The clock says 2026-12-16 10:00 in Vietnam. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class TripManagementTest {

    static final String TRIPS = "/api/providers/me/trips";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderTripFixtures p;

    @BeforeEach
    void setUp() {
        p = new ProviderTripFixtures(jdbc);
    }

    ResultActions create(String json) throws Exception {
        return mvc.perform(post(TRIPS).header("Authorization", p.bearer).contentType(APPLICATION_JSON).content(json));
    }

    UUID created(String date, String time) throws Exception {
        String body = create(p.tripJson(date, time)).andExpect(status().isCreated()).andReturn().getResponse()
                .getContentAsString();
        return UUID.fromString(JsonPath.read(body, "$.tripId"));
    }

    ResultActions update(UUID trip, String bearer, String json) throws Exception {
        return mvc.perform(put(TRIPS + "/{id}", trip).header("Authorization", bearer).contentType(APPLICATION_JSON)
                .content(json));
    }

    ResultActions remove(UUID trip, String bearer) throws Exception {
        return mvc.perform(delete(TRIPS + "/{id}", trip).header("Authorization", bearer));
    }

    ResultActions list(String bearer, String from, String to) throws Exception {
        return mvc.perform(get(TRIPS).param("from", from).param("to", to).header("Authorization", bearer));
    }

    @Test
    void createsReadsAndListsTrip() throws Exception {
        UUID trip = created("2026-12-20", "08:00");
        mvc.perform(get(TRIPS + "/{id}", trip).header("Authorization", p.bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.editable").value(true))
                .andExpect(jsonPath("$.openingPending").value(false))
                .andExpect(jsonPath("$.departureDate").value("2026-12-20"))
                .andExpect(jsonPath("$.departureTime").value("08:00"))
                .andExpect(jsonPath("$.departureAt").value("2026-12-20T01:00:00Z"))
                .andExpect(jsonPath("$.arrivalAt").value("2026-12-20T04:00:00Z"))
                .andExpect(jsonPath("$.fares[*].price", Matchers.containsInAnyOrder(250_000, 400_000)));
        list(p.bearer, "2026-12-20", "2026-12-20").andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tripId").value(trip.toString()))
                .andExpect(jsonPath("$.content[0].priceFrom").value(250_000));
        list(p.bearer, "2026-12-21", "2026-12-21").andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void listRangeIsValidated() throws Exception {
        list(p.bearer, "2026-12-20", "2026-12-19").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("to"));
        list(p.bearer, "2026-12-01", "2027-03-31").andExpect(status().isUnprocessableContent());
    }

    @Test
    void overlappingTripIsRejected() throws Exception {
        UUID first = created("2026-12-20", "08:00");
        create(p.tripJson("2026-12-20", "10:59")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VEHICLE_SCHEDULE_CONFLICT"))
                .andExpect(jsonPath("$.conflicts[0].tripId").value(first.toString()))
                .andExpect(jsonPath("$.conflicts[0].date").value("2026-12-20"))
                .andExpect(jsonPath("$.conflicts[0].departureTime").value("10:59"));
        create(p.tripJson("2026-12-20", "08:00")).andExpect(status().isConflict());
        create(p.tripJson("2026-12-20", "11:00")).andExpect(status().isCreated());
        create(ProviderTripFixtures.tripJson(p.catalog.routeId, p.secondVehicle(), "2026-12-20", "09:00", p.fares()))
                .andExpect(status().isCreated());
    }

    @Test
    void overnightTripBlocksNextMorning() throws Exception {
        created("2026-12-20", "23:00");
        create(p.tripJson("2026-12-21", "01:00")).andExpect(status().isConflict());
        create(p.tripJson("2026-12-21", "02:00")).andExpect(status().isCreated());
    }

    @Test
    void cancelledTripDoesNotBlock() throws Exception {
        UUID trip = created("2026-12-20", "08:00");
        jdbc.update("update trip set status = 'CANCELLED' where id = ?", trip);
        create(p.tripJson("2026-12-20", "09:00")).andExpect(status().isCreated());
    }

    @Test
    void updateExcludesItself() throws Exception {
        UUID trip = created("2026-12-20", "08:00");
        String json = p.tripJson("2026-12-20", "08:30").replace("250000", "270000");
        update(trip, p.bearer, json).andExpect(status().isOk())
                .andExpect(jsonPath("$.departureTime").value("08:30"))
                .andExpect(jsonPath("$.fares[*].price", Matchers.containsInAnyOrder(270_000, 400_000)));
    }

    @Test
    void onlyDraftCanBeEditedOrDeleted() throws Exception {
        UUID trip = created("2026-12-20", "08:00");
        for (String change : List.of("status = 'ON_SALE'", "status = 'DRAFT', opening_started_at = now()")) {
            jdbc.update("update trip set " + change + " where id = ?", trip);
            update(trip, p.bearer, p.tripJson("2026-12-20", "09:00")).andExpect(status().isConflict())
                    .andExpect(jsonPath("$.code").value("TRIP_NOT_EDITABLE"));
            remove(trip, p.bearer).andExpect(status().isConflict())
                    .andExpect(jsonPath("$.code").value("TRIP_NOT_EDITABLE"));
        }
        mvc.perform(get(TRIPS + "/{id}", trip).header("Authorization", p.bearer))
                .andExpect(jsonPath("$.editable").value(false))
                .andExpect(jsonPath("$.openingPending").value(true));
        jdbc.update("update trip set opening_started_at = null where id = ?", trip);
        remove(trip, p.bearer).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from trip_fare where trip_id = ?", Integer.class, trip)).isZero();
    }

    @Test
    void frozenDraftCanBeDeletedAfterDeparture() throws Exception {
        UUID trip = created("2026-12-20", "08:00");
        jdbc.update("update trip set opening_started_at = now(), departure_time = ? where id = ?",
                Timestamp.from(FixedClockConfig.NOW.minusSeconds(60)), trip);
        remove(trip, p.bearer).andExpect(status().isNoContent());
    }

    @Test
    void pastDepartureIsRejected() throws Exception {
        create(p.tripJson("2026-12-16", "09:59")).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("departureTime"));
    }

    @Test
    void incompleteOrTooLowFaresAreRejected() throws Exception {
        String one = "[{\"seatClassId\":\"%s\",\"price\":250000}]".formatted(p.catalog.classSleeper);
        create(ProviderTripFixtures.tripJson(p.catalog.routeId, p.catalog.vehicleId, "2026-12-20", "08:00", one))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("fares"));
        create(p.tripJson("2026-12-20", "08:00").replace("250000", "999")).andExpect(status().isUnprocessableContent());
    }

    @Test
    void inactiveOrForeignReferencesAreRejected() throws Exception {
        ProviderTripFixtures other = new ProviderTripFixtures(jdbc);
        create(ProviderTripFixtures.tripJson(other.catalog.routeId, p.catalog.vehicleId, "2026-12-20", "08:00", p.fares()))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ROUTE_NOT_FOUND"))
                .andExpect(jsonPath("$.errors[0].field").value("routeId"));
        create(ProviderTripFixtures.tripJson(p.catalog.routeId, other.catalog.vehicleId, "2026-12-20", "08:00", p.fares()))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VEHICLE_NOT_FOUND"));
        jdbc.update("update vehicle set status = 'INACTIVE' where id = ?", p.catalog.vehicleId);
        create(p.tripJson("2026-12-20", "08:00")).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VEHICLE_INACTIVE"));
        jdbc.update("update route set status = 'INACTIVE' where id = ?", p.catalog.routeId);
        create(p.tripJson("2026-12-20", "08:00")).andExpect(jsonPath("$.code").value("ROUTE_INACTIVE"));
    }

    @Test
    void otherProviderGets404() throws Exception {
        UUID trip = created("2026-12-20", "08:00");
        ProviderTripFixtures other = new ProviderTripFixtures(jdbc);
        mvc.perform(get(TRIPS + "/{id}", trip).header("Authorization", other.bearer)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TRIP_NOT_FOUND"));
        update(trip, other.bearer, other.tripJson("2026-12-20", "09:00")).andExpect(status().isNotFound());
        remove(trip, other.bearer).andExpect(status().isNotFound());
        list(other.bearer, "2026-12-20", "2026-12-20").andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void anonymousListingIsRejected() throws Exception {
        mvc.perform(get(TRIPS)).andExpect(status().isUnauthorized());
    }

    @Test
    void concurrentTripsForOneVehicleOnlyOneWins() throws Exception {
        List<Integer> statuses = Race.statuses(List.of(
                () -> create(p.tripJson("2026-12-20", "08:00")), () -> create(p.tripJson("2026-12-20", "09:00"))));
        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        assertThat(jdbc.queryForObject("select count(*) from trip where vehicle_id = ?", Integer.class,
                p.catalog.vehicleId)).isEqualTo(1);
    }

    /**
     * Different departures, because the unique (vehicle, departure) constraint already covers equal ones. Repeated:
     * without the vehicle lock a single round can still pass by luck.
     */
    @RepeatedTest(10)
    void concurrentMovesToOverlappingTimesOnlyOneWins() throws Exception {
        UUID first = created("2026-12-20", "08:00");
        UUID second = created("2026-12-21", "08:00");
        List<Integer> statuses = Race.statuses(List.of(
                () -> update(first, p.bearer, p.tripJson("2026-12-22", "08:00")),
                () -> update(second, p.bearer, p.tripJson("2026-12-22", "09:00"))));
        assertThat(statuses).containsExactlyInAnyOrder(200, 409);
        list(p.bearer, "2026-12-22", "2026-12-22").andExpect(jsonPath("$.totalElements").value(1));
    }

    @ParameterizedTest
    @ValueSource(strings = {"+300000-01-01", "+999999999-12-31"})
    void listDatesOutsideTheCalendarAreRejected(String date) throws Exception {
        listWith("from", date).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("from"));
        listWith("to", date).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("to"));
    }

    /** The date filter sends the year while it is still being typed. */
    @ParameterizedTest
    @ValueSource(strings = {"0202-12-20", "9999-12-31"})
    void listAcceptsAnyFourDigitYear(String from) throws Exception {
        listWith("from", from).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
    }

    ResultActions listWith(String name, String date) throws Exception {
        return mvc.perform(get(TRIPS).param(name, date).header("Authorization", p.bearer));
    }

    @Test
    void departureDateOutsideTheCalendarIsRejected() throws Exception {
        create(p.tripJson("+300000-01-01", "08:00")).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("departureDate"));
    }
}

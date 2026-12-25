package com.transportation.transport.trip.management;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderTripFixtures;
import com.transportation.transport.support.Race;
import com.transportation.transport.support.TestJwtConfig;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Task 18: weekly schedules create DRAFT trips, all or nothing (plan T5). Now is Wednesday 2026-12-16 10:00. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class TripScheduleTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderTripFixtures p;

    @BeforeEach
    void setUp() {
        p = new ProviderTripFixtures(jdbc);
    }

    ResultActions schedule(String start, String end, String days) throws Exception {
        return mvc.perform(post("/api/providers/me/trip-schedules").header("Authorization", p.bearer)
                .contentType(APPLICATION_JSON).content("""
                        {"routeId":"%s","vehicleId":"%s","departureTime":"08:00","startDate":"%s","endDate":"%s",
                         "daysOfWeek":%s,"fares":%s}"""
                        .formatted(p.catalog.routeId, p.catalog.vehicleId, start, end, days, p.fares())));
    }

    int trips() {
        return jdbc.queryForObject("select count(*) from trip where provider_id = ?", Integer.class, p.catalog.providerId);
    }

    ResultActions createTrip(String date) throws Exception {
        return mvc.perform(post("/api/providers/me/trips").header("Authorization", p.bearer)
                .contentType(APPLICATION_JSON).content(p.tripJson(date, "09:00")));
    }

    void existingTrip(String date) throws Exception {
        createTrip(date).andExpect(status().isCreated());
    }

    @Test
    void createsOneDraftPerMatchingDay() throws Exception {
        String body = schedule("2026-12-21", "2027-01-03", "[1,5]").andExpect(status().isCreated())
                .andExpect(jsonPath("$.tripCount").value(4))
                .andExpect(jsonPath("$.dates", Matchers.contains("2026-12-21", "2026-12-25", "2026-12-28", "2027-01-01")))
                .andReturn().getResponse().getContentAsString();
        String scheduleId = JsonPath.read(body, "$.scheduleId");
        mvc.perform(get("/api/providers/me/trips").param("from", "2026-12-20").param("to", "2027-01-10")
                        .param("scheduleId", scheduleId).header("Authorization", p.bearer))
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.content[*].departureTime", Matchers.everyItem(Matchers.is("08:00"))))
                .andExpect(jsonPath("$.content[*].status", Matchers.everyItem(Matchers.is("DRAFT"))))
                .andExpect(jsonPath("$.content[*].priceFrom", Matchers.everyItem(Matchers.is(250_000))));
    }

    @Test
    void anyConflictCreatesNothing() throws Exception {
        existingTrip("2026-12-25");
        existingTrip("2026-12-28");
        schedule("2026-12-21", "2027-01-03", "[1,5]").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VEHICLE_SCHEDULE_CONFLICT"))
                .andExpect(jsonPath("$.conflicts[*].date", Matchers.contains("2026-12-25", "2026-12-28")));
        assertThat(trips()).isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from trip_schedule where provider_id = ?", Integer.class,
                p.catalog.providerId)).isZero();
    }

    /** Repeated: without the vehicle lock a single round can still pass by luck. */
    @RepeatedTest(10)
    void concurrentScheduleAndTripOnlyOneWins() throws Exception {
        List<Integer> statuses = Race.statuses(List.of(
                () -> schedule("2026-12-21", "2026-12-23", "[1,2,3]"), () -> createTrip("2026-12-22")));
        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        // All three trips of the schedule, or only the single trip.
        assertThat(trips()).isEqualTo(statuses.getFirst() == 201 ? 3 : 1);
    }

    @Test
    void dailyScheduleLongerThanADayConflictsWithItself() throws Exception {
        jdbc.update("update route_stop set offset_min = 1800 where route_id = ? and stop_seq = 3", p.catalog.routeId);
        schedule("2026-12-21", "2026-12-23", "[1,2,3]").andExpect(status().isConflict())
                .andExpect(jsonPath("$.conflicts[0].date").value("2026-12-22"))
                .andExpect(jsonPath("$.conflicts[0].tripId").doesNotExist());
        assertThat(trips()).isZero();
    }

    @Test
    void todaysPassedDepartureIsSkipped() throws Exception {
        schedule("2026-12-16", "2026-12-17", "[1,2,3,4,5,6,7]").andExpect(status().isCreated())
                .andExpect(jsonPath("$.dates", Matchers.contains("2026-12-17")));
    }

    @Test
    void startAfterEndIsRejected() throws Exception {
        schedule("2026-12-21", "2026-12-20", "[1]").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("START_DATE_AFTER_END_DATE"))
                .andExpect(jsonPath("$.errors[*].field", Matchers.contains("startDate")));
        assertThat(trips()).isZero();
    }

    /** 21 December 2026 is a Monday. */
    @Test
    void startAndEndOnTheSameDayIsAllowed() throws Exception {
        schedule("2026-12-21", "2026-12-21", "[1]").andExpect(status().isCreated())
                .andExpect(jsonPath("$.dates", Matchers.contains("2026-12-21")));
    }

    @Test
    void rangeAndDaysAreValidated() throws Exception {
        schedule("2026-12-21", "2027-02-22", "[1]").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("endDate"));
        schedule("2026-12-21", "2026-12-22", "[7]").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("daysOfWeek"));
        assertThat(trips()).isZero();
    }

    @Test
    void datesOutsideTheCalendarAreRejected() throws Exception {
        schedule("+300000-01-01", "+300000-01-07", "[1]").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[*].field", Matchers.containsInAnyOrder("startDate", "endDate")));
    }
}

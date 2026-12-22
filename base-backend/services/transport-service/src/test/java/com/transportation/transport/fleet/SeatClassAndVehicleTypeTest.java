package com.transportation.transport.fleet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Task 17: seat classes with amenities (C9) and vehicle types with a category (C8). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class SeatClassAndVehicleTypeTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderFixtures.Fixture provider;

    @BeforeEach
    void setUp() {
        provider = ProviderFixtures.approvedProvider(jdbc);
    }

    @Test
    void createListAndUpdateSeatClass() throws Exception {
        String created = mvc.perform(post("/api/providers/me/seat-classes").header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"Giường VIP\",\"amenities\":[\"Wifi\",\"Nước uống\"]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amenities", Matchers.contains("Wifi", "Nước uống")))
                .andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(com.jayway.jsonpath.JsonPath.read(created, "$.seatClassId"));
        assertThat(jdbc.queryForObject("select amenities from seat_class where id = ?", String.class, id))
                .isEqualTo("Wifi, Nước uống");
        mvc.perform(put("/api/providers/me/seat-classes/{id}", id).header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"Giường VIP+\",\"amenities\":[\"Chăn\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Giường VIP+"))
                .andExpect(jsonPath("$.amenities", Matchers.contains("Chăn")));
        mvc.perform(get("/api/providers/me/seat-classes").header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$[*].seatClassId", Matchers.contains(id.toString())));
    }

    @Test
    void seatClassNameIsUniquePerProviderIgnoringCase() throws Exception {
        FleetRequests.seatClass(mvc, provider.bearer(), "VIP");
        mvc.perform(post("/api/providers/me/seat-classes").header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"vip\",\"amenities\":[]}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SEAT_CLASS_NAME_TAKEN"));
        ProviderFixtures.Fixture other = ProviderFixtures.approvedProvider(jdbc);
        FleetRequests.seatClass(mvc, other.bearer(), "VIP");
    }

    @Test
    void vehicleTypeHasCategory() throws Exception {
        UUID id = FleetRequests.vehicleType(mvc, provider.bearer(), "Limousine 9 chỗ", "LIMOUSINE");
        mvc.perform(get("/api/providers/me/vehicle-types").header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$[0].vehicleTypeId").value(id.toString()))
                .andExpect(jsonPath("$[0].category").value("LIMOUSINE"));
        mvc.perform(put("/api/providers/me/vehicle-types/{id}", id).header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"Xe khách 29 chỗ\",\"category\":\"COACH\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.category").value("COACH"));
    }

    @Test
    void otherProviderCannotUpdate() throws Exception {
        UUID seatClass = FleetRequests.seatClass(mvc, provider.bearer(), "Thường");
        UUID type = FleetRequests.vehicleType(mvc, provider.bearer(), "Giường nằm", "COACH");
        ProviderFixtures.Fixture other = ProviderFixtures.approvedProvider(jdbc);
        mvc.perform(put("/api/providers/me/seat-classes/{id}", seatClass).header("Authorization", other.bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"X\",\"amenities\":[]}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("SEAT_CLASS_NOT_FOUND"));
        mvc.perform(put("/api/providers/me/vehicle-types/{id}", type).header("Authorization", other.bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"X\",\"category\":\"COACH\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("VEHICLE_TYPE_NOT_FOUND"));
        mvc.perform(get("/api/providers/me/seat-classes").header("Authorization", other.bearer()))
                .andExpect(jsonPath("$", Matchers.hasSize(0)));
    }

    @Test
    void tooManyAmenitiesReturns422() throws Exception {
        String eleven = "\"a\",".repeat(10) + "\"a\"";
        mvc.perform(post("/api/providers/me/seat-classes").header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("{\"name\":\"Nhiều\",\"amenities\":[" + eleven + "]}"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("amenities"));
    }
}

package com.transportation.transport.fleet;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.springframework.test.web.servlet.MockMvc;

/** Creates fleet resources through the API, for tests that need them as a starting point. */
final class FleetRequests {

    private FleetRequests() {
    }

    static UUID seatClass(MockMvc mvc, String bearer, String name) throws Exception {
        return id(mvc, bearer, "/api/providers/me/seat-classes",
                "{\"name\":\"%s\",\"amenities\":[\"Wifi\"]}".formatted(name), "$.seatClassId");
    }

    static UUID vehicleType(MockMvc mvc, String bearer, String name, String category) throws Exception {
        return id(mvc, bearer, "/api/providers/me/vehicle-types",
                "{\"name\":\"%s\",\"category\":\"%s\"}".formatted(name, category), "$.vehicleTypeId");
    }

    static UUID layout(MockMvc mvc, String bearer, String template, UUID seatClassId) throws Exception {
        return id(mvc, bearer, "/api/providers/me/seat-layouts",
                "{\"name\":\"Sơ đồ %s\",\"templateCode\":\"%s\",\"defaultSeatClassId\":\"%s\"}"
                        .formatted(template, template, seatClassId), "$.layoutId");
    }

    private static UUID id(MockMvc mvc, String bearer, String path, String json, String idPath) throws Exception {
        String body = mvc.perform(post(path).header("Authorization", bearer).contentType(APPLICATION_JSON).content(json))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(body, idPath));
    }
}

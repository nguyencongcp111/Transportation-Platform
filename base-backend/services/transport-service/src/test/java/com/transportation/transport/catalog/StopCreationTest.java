package com.transportation.transport.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.common.text.TextNormalizer;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Plan C3: stops are shared; a provider may add one that does not exist yet. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class StopCreationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    final String suffix = UUID.randomUUID().toString().substring(0, 6);

    ResultActions create(String bearer, String name, String ward, String province) throws Exception {
        return mvc.perform(post("/api/stops").header("Authorization", bearer).contentType(APPLICATION_JSON)
                .content("{\"name\":\"%s\",\"ward\":\"%s\",\"province\":\"%s\",\"address\":\"Quốc lộ 1A\"}"
                        .formatted(name, ward, province)));
    }

    @Test
    void providerCreatesStop() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        String name = "Bến xe Đồng Văn " + suffix;
        String body = create(p.bearer(), name, "P. Đồng Văn", "Hà Nam")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(name))
                .andExpect(jsonPath("$.province").value("Hà Nam"))
                .andReturn().getResponse().getContentAsString();
        UUID stopId = UUID.fromString(JsonPath.read(body, "$.stopId"));
        assertThat(jdbc.queryForObject("select name_normalized from stop where id = ?", String.class, stopId))
                .isEqualTo(TextNormalizer.normalize(name));
        mvc.perform(get("/api/stops/suggestions").param("query", "dong van " + suffix))
                .andExpect(jsonPath("$[*].stopId", Matchers.hasItem(stopId.toString())));
    }

    @Test
    void duplicateNameInSameProvinceIsRejected() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        String first = create(p.bearer(), "Bến xe Phủ Lý " + suffix, "P. Đồng Văn", "Hà Nam")
                .andReturn().getResponse().getContentAsString();
        create(p.bearer(), "BEN XE PHU LY " + suffix, "P. Đồng Văn", "Hà Nam")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STOP_ALREADY_EXISTS"))
                .andExpect(jsonPath("$.stopId").value(JsonPath.<String>read(first, "$.stopId")));
    }

    @Test
    void provinceWrittenWithoutAccentsOrInOtherCaseIsTheSameProvince() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        String first = create(p.bearer(), "Bến xe Kiện Khê " + suffix, "P. Đồng Văn", "Hà Nam")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        for (String province : new String[] {"ha nam", "HÀ NAM", " Hà  Nam "}) {
            create(p.bearer(), "Ben xe Kien Khe " + suffix, "P. Đồng Văn", province)
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.code").value("STOP_ALREADY_EXISTS"))
                    .andExpect(jsonPath("$.stopId").value(JsonPath.<String>read(first, "$.stopId")));
        }
    }

    @Test
    void sameNameInAnotherProvinceIsAllowed() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        create(p.bearer(), "Bến xe Trung tâm " + suffix, "P. Đồng Văn", "Hà Nam").andExpect(status().isCreated());
        create(p.bearer(), "Bến xe Trung tâm " + suffix, "P. Đồng Văn", "Nam Định").andExpect(status().isCreated());
    }

    @Test
    void invalidInputReturns422() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        create(p.bearer(), "", "P. Đồng Văn", "x".repeat(101))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[*].field", Matchers.containsInAnyOrder("name", "province")));
    }

    @Test
    void customerCannotCreateStop() throws Exception {
        create(TestTokens.bearer(UUID.randomUUID(), "customer"), "Bến xe X " + suffix, "P. Đồng Văn", "Hà Nam")
                .andExpect(status().isForbidden());
    }

    @Test
    void wardIsStoredAndReturned() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        create(p.bearer(), "Bến xe Duy Tiên " + suffix, " P. Đồng Văn ", "Hà Nam")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ward").value("P. Đồng Văn"));
        mvc.perform(get("/api/stops/suggestions").param("query", "duy tien " + suffix))
                .andExpect(jsonPath("$[0].ward").value("P. Đồng Văn"))
                .andExpect(jsonPath("$[0].province").value("Hà Nam"));
    }

    @Test
    void sameNameInAnotherWardIsAllowed() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        create(p.bearer(), "Ngã tư Chợ " + suffix, "P. Phủ Lý", "Hà Nam").andExpect(status().isCreated());
        create(p.bearer(), "Ngã tư Chợ " + suffix, "P. Đồng Văn", "Hà Nam").andExpect(status().isCreated());
    }

    @Test
    void sameWardWrittenDifferentlyIsRejected() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        String first = create(p.bearer(), "Bến xe Lê Chân " + suffix, "P. Phủ Lý", "Hà Nam")
                .andReturn().getResponse().getContentAsString();
        create(p.bearer(), "Bến xe Lê Chân " + suffix, "Phường phủ lý", "Hà Nam")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STOP_ALREADY_EXISTS"))
                .andExpect(jsonPath("$.stopId").value(JsonPath.<String>read(first, "$.stopId")));
    }

    @Test
    void oldStopWithoutWardStillBlocksItsName() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        UUID old = UUID.randomUUID();
        String name = "Bến xe Cũ " + suffix;
        jdbc.update("insert into stop (id, name, name_normalized, province, created_at, updated_at)"
                + " values (?, ?, ?, 'Hà Nam', now(), now())", old, name, TextNormalizer.normalize(name));
        create(p.bearer(), name, "P. Phủ Lý", "Hà Nam")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.stopId").value(old.toString()));
    }

    @Test
    void wardIsRequired() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        create(p.bearer(), "Bến xe Y " + suffix, "", "Hà Nam")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[*].field", Matchers.contains("ward")));
    }
}

package com.transportation.transport.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** A signed-in user applies to become a provider (task 15, design §12.4 step 1). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class ProviderApplicationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ResultActions submit(UUID user, String body) throws Exception {
        return mvc.perform(put("/api/providers/me/application").header("Authorization",
                TestTokens.bearer(user, "customer")).contentType(APPLICATION_JSON).content(body));
    }

    ResultActions mine(UUID user) throws Exception {
        return mvc.perform(get("/api/providers/me/application")
                .header("Authorization", TestTokens.bearer(user, "customer")));
    }

    @Test
    void noApplicationReturns404() throws Exception {
        mine(UUID.randomUUID())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PROVIDER_APPLICATION_NOT_FOUND"));
    }

    @Test
    void firstSubmissionCreatesPendingApplication() throws Exception {
        UUID user = UUID.randomUUID();
        String taxCode = ProviderRequests.taxCode();
        submit(user, ProviderRequests.application(" Nhà xe Hoàng Long ", taxCode))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.name").value("Nhà xe Hoàng Long"))
                .andExpect(jsonPath("$.taxCode").value(taxCode))
                .andExpect(jsonPath("$.address").value("Số 1 Giải Phóng, Hà Nội"))
                .andExpect(jsonPath("$.phone").value("0912345678"))
                .andExpect(jsonPath("$.email").value("lienhe@hoanglong.vn"))
                .andExpect(jsonPath("$.rejectionReason").doesNotExist())
                .andExpect(jsonPath("$.submittedAt").value(FixedClockConfig.NOW.toString()));
        mine(user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.taxCode").value(taxCode));
        UUID applicant = jdbc.queryForObject("select applicant_user_id from provider where tax_code = ?",
                UUID.class, taxCode);
        assertThat(applicant).isEqualTo(user);
    }

    @Test
    void taxCodeOfAnotherProviderIsRejected() throws Exception {
        String taxCode = ProviderRequests.taxCode();
        submit(UUID.randomUUID(), ProviderRequests.application("Nhà xe A", taxCode)).andExpect(status().isCreated());
        submit(UUID.randomUUID(), ProviderRequests.application("Nhà xe B", taxCode))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TAX_CODE_ALREADY_REGISTERED"));
    }

    @Test
    void rejectedApplicationReleasesItsTaxCode() throws Exception {
        // Someone files another company's tax code and is rejected: the real company can still register it.
        UUID impostor = UUID.randomUUID();
        String taxCode = ProviderRequests.taxCode();
        submit(impostor, ProviderRequests.application("Nhà xe Giả", taxCode)).andExpect(status().isCreated());
        jdbc.update("update provider set status = 'REJECTED', rejection_reason = 'Sai mã số thuế'"
                + " where applicant_user_id = ?", impostor);
        submit(UUID.randomUUID(), ProviderRequests.application("Nhà xe Thật", taxCode))
                .andExpect(status().isCreated());
        // The rejected applicant cannot take it back by resubmitting.
        submit(impostor, ProviderRequests.application("Nhà xe Giả", taxCode))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TAX_CODE_ALREADY_REGISTERED"));
    }

    @Test
    void resubmittingOwnTaxCodeIsAllowed() throws Exception {
        UUID user = UUID.randomUUID();
        String taxCode = ProviderRequests.taxCode();
        String first = submit(user, ProviderRequests.application("Nhà xe A", taxCode))
                .andReturn().getResponse().getContentAsString();
        Number firstVersion = JsonPath.read(first, "$.version");
        String second = submit(user, ProviderRequests.application("Nhà xe An Phát", taxCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Nhà xe An Phát"))
                .andReturn().getResponse().getContentAsString();
        Number secondVersion = JsonPath.read(second, "$.version");
        assertThat(secondVersion.longValue()).isGreaterThan(firstVersion.longValue());
    }

    @Test
    void resubmissionAfterRejectionReturnsToPending() throws Exception {
        UUID user = UUID.randomUUID();
        submit(user, ProviderRequests.application("Nhà xe A", ProviderRequests.taxCode()));
        jdbc.update("update provider set status = 'REJECTED', rejection_reason = 'Thiếu giấy phép'"
                + " where applicant_user_id = ?", user);
        mine(user).andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Thiếu giấy phép"));
        submit(user, ProviderRequests.application("Nhà xe A", ProviderRequests.taxCode()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.rejectionReason").doesNotExist());
    }

    @Test
    void approvedApplicationIsLocked() throws Exception {
        UUID user = UUID.randomUUID();
        submit(user, ProviderRequests.application("Nhà xe A", ProviderRequests.taxCode()));
        jdbc.update("update provider set status = 'APPROVED' where applicant_user_id = ?", user);
        submit(user, ProviderRequests.application("Nhà xe B", ProviderRequests.taxCode()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PROVIDER_APPLICATION_LOCKED"));
    }

    @Test
    void existingStaffCannotApply() throws Exception {
        UUID user = UUID.randomUUID();
        CatalogFixtures catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
        jdbc.update("insert into provider_staff (provider_id, user_id, position) values (?, ?, 'MANAGER')",
                catalog.providerId, user);
        submit(user, ProviderRequests.application("Nhà xe A", ProviderRequests.taxCode()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ALREADY_PROVIDER_STAFF"));
    }

    @Test
    void invalidInputReturns422() throws Exception {
        submit(UUID.randomUUID(), """
                {"name":"","taxCode":"123","address":"Hà Nội","phone":"abc","email":"x"}""")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field",
                        containsInAnyOrder("name", "taxCode", "phone", "email")));
    }
}

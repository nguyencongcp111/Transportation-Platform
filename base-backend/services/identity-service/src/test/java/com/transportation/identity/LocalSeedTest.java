package com.transportation.identity;

import static org.hamcrest.Matchers.contains;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

class LocalSeedTest {

    static final String LOGIN = "{\"email\":\"%s\",\"password\":\"Demo@12345\"}";

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    @ActiveProfiles({"test", "local-seed"})
    @Import(TestcontainersConfiguration.class)
    class WithSeed {

        @Autowired
        MockMvc mvc;

        @Test
        void demoAccountsCanLogIn() throws Exception {
            mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content(LOGIN.formatted("provider@demo.local")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.user.id").value("00000000-0000-0000-0000-00000000a002"))
                    .andExpect(jsonPath("$.user.roles", contains("customer", "provider")));
            for (String email : new String[] {"customer@demo.local", "driver@demo.local", "admin@demo.local",
                    "supporter@demo.local"}) {
                mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content(LOGIN.formatted(email)))
                        .andExpect(status().isOk());
            }
        }
    }

    @Nested
    @SpringBootTest
    @AutoConfigureMockMvc
    @ActiveProfiles("test")
    @Import(TestcontainersConfiguration.class)
    class WithoutSeed {

        @Autowired
        MockMvc mvc;

        @Test
        void seedNotLoadedInTestProfile() throws Exception {
            mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content(LOGIN.formatted("admin@demo.local")))
                    .andExpect(status().isUnauthorized());
        }
    }
}

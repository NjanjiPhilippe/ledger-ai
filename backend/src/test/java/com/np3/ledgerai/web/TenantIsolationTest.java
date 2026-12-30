package com.np3.ledgerai.web;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Two companies on the whole application (HTTP, security, use cases, database): the admin of one never reads nor
 * changes the books of the other, even with the exact identifiers. What belongs to somebody else answers like what
 * does not exist (404), so the API does not reveal that it is there.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "ledgerai.advisor.provider=stub")
class TenantIsolationTest {

    @Autowired
    private MockMvc mockMvc;

    // New companies for every test: the database is shared by the tests of the class.
    private final RequestPostProcessor owner = adminOf(UUID.randomUUID());
    private final RequestPostProcessor stranger = adminOf(UUID.randomUUID());

    private String cash;
    private String sales;
    private String posted;
    private String draft;

    @BeforeEach
    void theOwnerKeepsBooks() throws Exception {
        cash = createAccount(owner, "Cash", "ASSET");
        sales = createAccount(owner, "Sales", "REVENUE");
        posted = id(record(owner, cash, sales).andExpect(status().isCreated()));
        mockMvc.perform(post("/api/v1/journal-entries/{id}/post", posted).with(owner)).andExpect(status().isOk());
        draft = id(record(owner, cash, sales).andExpect(status().isCreated()));
    }

    @Test
    void theOwnerSeesItsOwnBooks() throws Exception {
        // Guards the other tests: without this, empty answers could just mean that nothing was recorded.
        as(owner, get("/api/v1/accounts")).andExpect(jsonPath("$.content", hasSize(2)));
        as(owner, get("/api/v1/journal-entries")).andExpect(jsonPath("$.content", hasSize(2)));
        as(owner, get("/api/v1/reports/trial-balance")).andExpect(jsonPath("$.lines", hasSize(2)));
    }

    @Test
    void listsAndReportsOfAnotherCompanyAreEmpty() throws Exception {
        as(stranger, get("/api/v1/accounts")).andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));
        as(stranger, get("/api/v1/journal-entries")).andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));
        as(stranger, get("/api/v1/journal-entries").param("accountId", cash)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));
        as(stranger, get("/api/v1/reports/trial-balance")).andExpect(status().isOk())
                .andExpect(jsonPath("$.lines", hasSize(0)));
        as(stranger, get("/api/v1/reports/trial-balance").param("from", "2000-01-01T00:00:00Z"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.lines", hasSize(0)));
    }

    @Test
    void anotherCompanysRecordsCannotBeReadByIdentifier() throws Exception {
        as(stranger, get("/api/v1/accounts/{id}", cash)).andExpect(status().isNotFound());
        as(stranger, get("/api/v1/accounts/{id}/balance", cash)).andExpect(status().isNotFound());
        as(stranger, get("/api/v1/journal-entries/{id}", posted)).andExpect(status().isNotFound());
    }

    @Test
    void anotherCompanysRecordsCannotBeChanged() throws Exception {
        as(stranger, put("/api/v1/accounts/{id}", cash).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Hijacked\",\"active\":false}")).andExpect(status().isNotFound());
        as(stranger, post("/api/v1/journal-entries/{id}/post", draft)).andExpect(status().isNotFound());
        as(stranger, post("/api/v1/journal-entries/{id}/reverse", posted)).andExpect(status().isNotFound());

        as(owner, get("/api/v1/accounts/{id}", cash)).andExpect(jsonPath("$.name").value("Cash"));
        as(owner, get("/api/v1/journal-entries/{id}", draft)).andExpect(jsonPath("$.status").value("DRAFT"));
        as(owner, get("/api/v1/journal-entries/{id}", posted)).andExpect(jsonPath("$.status").value("POSTED"));
    }

    @Test
    void anEntryCannotUseAnotherCompanysAccount() throws Exception {
        String ownAccount = createAccount(stranger, "Bank", "ASSET");

        record(stranger, ownAccount, sales).andExpect(status().isBadRequest());
    }

    @Test
    void rebuildingOneCompanysBalancesLeavesTheOthersAlone() throws Exception {
        Object before = balanceLines(owner);

        as(stranger, post("/api/v1/admin/projections/balances/rebuild")).andExpect(status().is2xxSuccessful());

        assertThat(balanceLines(owner)).isEqualTo(before);
    }

    @Test
    void theAdvisorOnlyReadsTheBooksOfTheCallersCompany() throws Exception {
        as(owner, post("/api/v1/advisor/analyze-ledger")).andExpect(status().isOk());
        // Nothing posted in its own books: there is nothing to analyze, whatever the owner has recorded.
        as(stranger, post("/api/v1/advisor/analyze-ledger")).andExpect(status().isConflict());
    }

    @Test
    void namingOnesCompanyDoesNotNameTheOther() throws Exception {
        as(owner, get("/api/v1/me")).andExpect(jsonPath("$.companyName").isEmpty());

        name(owner, "Acme").andExpect(status().isOk());
        name(owner, "Acme SARL").andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Acme SARL"));

        as(owner, get("/api/v1/me")).andExpect(jsonPath("$.companyName").value("Acme SARL"));
        as(stranger, get("/api/v1/me")).andExpect(jsonPath("$.companyName").isEmpty());
    }

    @Test
    void onlyAnAdministratorNamesTheCompanyAndTheNameIsRequired() throws Exception {
        RequestPostProcessor accountant = member(UUID.randomUUID(), "ROLE_ACCOUNTANT");

        name(accountant, "Acme").andExpect(status().isForbidden());
        name(owner, " ").andExpect(status().isBadRequest());
        name(owner, "a".repeat(121)).andExpect(status().isBadRequest());
    }

    @Test
    void aUserWithoutACompanyIsRefused() throws Exception {
        RequestPostProcessor nobody = jwt().jwt(token -> token.subject(UUID.randomUUID().toString()))
                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));

        as(nobody, get("/api/v1/me")).andExpect(status().isForbidden());
        as(nobody, get("/api/v1/accounts")).andExpect(status().isForbidden());
        as(nobody, get("/api/v1/reports/trial-balance")).andExpect(status().isForbidden());
        as(nobody, post("/api/v1/advisor/analyze-ledger")).andExpect(status().isForbidden());
        as(nobody, post("/api/v1/admin/projections/balances/rebuild")).andExpect(status().isForbidden());

        // Same bodies as an accepted request: an invalid one would answer 400 before the company is checked.
        analyze(owner).andExpect(status().isOk());
        analyze(nobody).andExpect(status().isForbidden());
        name(nobody, "Acme").andExpect(status().isForbidden());
        requestAccount(nobody, "Cash", "ASSET").andExpect(status().isForbidden());
    }

    private ResultActions as(RequestPostProcessor user, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.with(user));
    }

    private ResultActions name(RequestPostProcessor user, String name) throws Exception {
        return as(user, put("/api/v1/company").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"%s\"}".formatted(name)));
    }

    private ResultActions analyze(RequestPostProcessor user) throws Exception {
        return as(user, post("/api/v1/advisor/analyze").contentType(MediaType.APPLICATION_JSON).content("""
                {"currencyCode":"XAF","totalDebits":"1000","totalCredits":"1000","balances":[
                  {"accountId":"%s","accountName":"Cash","accountType":"ASSET","balance":"1000"}]}"""
                .formatted(UUID.randomUUID())));
    }

    private Object balanceLines(RequestPostProcessor user) throws Exception {
        return JsonPath.read(as(user, get("/api/v1/reports/trial-balance")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.lines");
    }

    private String createAccount(RequestPostProcessor user, String name, String type) throws Exception {
        return id(requestAccount(user, name, type).andExpect(status().isCreated()));
    }

    private ResultActions requestAccount(RequestPostProcessor user, String name, String type) throws Exception {
        return as(user, post("/api/v1/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"%s\",\"type\":\"%s\",\"currencyCode\":\"XAF\"}".formatted(name, type)));
    }

    private ResultActions record(RequestPostProcessor user, String debited, String credited) throws Exception {
        return as(user, post("/api/v1/journal-entries").contentType(MediaType.APPLICATION_JSON).content("""
                {"description":"Sale","currencyCode":"XAF","lines":[
                  {"accountId":"%s","amount":"1000","entryType":"DEBIT"},
                  {"accountId":"%s","amount":"1000","entryType":"CREDIT"}]}""".formatted(debited, credited)));
    }

    private static String id(ResultActions created) throws Exception {
        return JsonPath.read(created.andReturn().getResponse().getContentAsString(), "$.id");
    }

    private static RequestPostProcessor adminOf(UUID company) {
        return member(company, "ROLE_ADMIN");
    }

    private static RequestPostProcessor member(UUID company, String role) {
        return jwt().jwt(token -> token.subject(UUID.randomUUID().toString()).claim("tenant_id", company.toString()))
                .authorities(new SimpleGrantedAuthority(role));
    }
}

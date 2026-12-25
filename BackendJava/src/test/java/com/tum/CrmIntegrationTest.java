package com.tum;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CrmIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void crmFeatureFlagAndRolesControlAccess() throws Exception {
        String owner = login("lucia@estudionorte.mx", "tum2026");
        JsonNode crm = ensureCrmEnabled(owner);
        assertThat(crm.path("enabled").asBoolean()).isTrue();
        assertThat(crm.path("role").asText()).isEqualTo("responsable");
        assertThat(crm.path("members").toString()).contains("lucia@estudionorte.mx");

        String anaId = memberId(owner, "ana@estudionorte.mx");
        patchRole(owner, anaId, "lector");
        String ana = login("ana@estudionorte.mx", "tum2026");
        JsonNode reader = getJson("/api/crm", ana);
        assertThat(reader.path("role").asText()).isEqualTo("lector");
        postJson("/api/crm/accounts", ana, Map.of("name", "Cuenta prohibida " + suffix()), 403);
        patchJson("/api/crm/settings", ana, Map.of("enabled", false), 403);

        patchRole(owner, anaId, "vendedor");
        JsonNode created = postJson("/api/crm/accounts", ana, Map.of(
                "name", "Cuenta vendedor " + suffix(),
                "ownerId", anaId
        ), 201);
        assertThat(created.path("accounts").toString()).contains("Cuenta vendedor");

        patchJson("/api/crm/members/" + anaId, ana, Map.of("role", "lector"), 403);
        patchJson("/api/crm/members/" + anaId, owner, Map.of("role", "ninguno"), 200);
        mockMvc.perform(get("/api/crm").header("Authorization", bearer(ana)))
                .andExpect(status().isForbidden());

        // El propietario no puede quedarse sin acceso al CRM.
        String ownerId = getJson("/api/crm", owner).path("members").findValues("id").get(0).asText();
        for (JsonNode member : getJson("/api/crm", owner).path("members")) {
            if ("lucia@estudionorte.mx".equals(member.path("email").asText())) {
                mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                .patch("/api/crm/members/" + member.path("id").asText())
                                .header("Authorization", bearer(owner))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("role", "ninguno"))))
                        .andExpect(status().isConflict());
            }
        }
        assertThat(ownerId).isNotBlank();
        patchRole(owner, anaId, "vendedor");
    }

    @Test
    void crmAccountContactActivityNoteAndLeadConversionWork() throws Exception {
        String owner = login("lucia@estudionorte.mx", "tum2026");
        ensureCrmEnabled(owner);
        String anaId = memberId(owner, "ana@estudionorte.mx");
        patchRole(owner, anaId, "vendedor");

        String marker = suffix();
        String accountName = "Cliente CRM " + marker;
        String contactEmail = "contacto." + marker + "@cliente.test";
        JsonNode createdAccount = postJson("/api/crm/accounts", owner, Map.of(
                "name", accountName,
                "website", "https://cliente.test",
                "industry", "Servicios",
                "phone", "555-0100",
                "description", "Cuenta de prueba CRM",
                "ownerId", anaId
        ), 201);
        JsonNode account = byField(createdAccount.path("accounts"), "name", accountName);
        String accountId = account.path("id").asText();
        assertThat(account.path("ownerId").asText()).isEqualTo(anaId);

        JsonNode createdContact = postJson("/api/crm/contacts", anaId.equals("") ? owner : login("ana@estudionorte.mx", "tum2026"), Map.of(
                "accountId", accountId,
                "name", "Contacto " + marker,
                "email", contactEmail,
                "phone", "555-0101",
                "jobTitle", "Dirección",
                "notes", "Contacto principal"
        ), 201);
        JsonNode contact = byField(createdContact.path("contacts"), "email", contactEmail);
        assertThat(contact.path("accountId").asText()).isEqualTo(accountId);

        JsonNode accountAfterNote = postJson("/api/crm/notes", owner, Map.of(
                "targetType", "cuenta",
                "targetId", accountId,
                "body", "Nota inicial de la cuenta"
        ), 200);
        assertThat(accountAfterNote.path("notes").toString()).contains("Nota inicial de la cuenta");

        JsonNode afterActivity = postJson("/api/crm/activities", owner, Map.of(
                "type", "llamada",
                "subject", "Llamada de descubrimiento",
                "description", "Conocer presupuesto y alcance",
                "targetType", "cuenta",
                "targetId", accountId,
                "ownerId", anaId,
                "completed", true
        ), 201);
        JsonNode activity = byField(afterActivity.path("activities"), "subject", "Llamada de descubrimiento");
        assertThat(activity.path("type").asText()).isEqualTo("llamada");
        assertThat(activity.path("targetId").asText()).isEqualTo(accountId);
        assertThat(activity.path("completed").asBoolean()).isTrue();

        JsonNode leadCreated = postJson("/api/crm/leads", owner, Map.of(
                "name", "Lead " + marker,
                "company", accountName,
                "email", contactEmail,
                "phone", "555-0102",
                "source", "Referido",
                "notes", "Interesado en el plan anual"
        ), 201);
        JsonNode lead = byField(leadCreated.path("leads"), "email", contactEmail);
        String leadId = lead.path("id").asText();
        assertThat(lead.path("status").asText()).isEqualTo("nuevo");

        JsonNode converted = postJson("/api/crm/leads/" + leadId + "/convert", owner, Map.of(
                "opportunityName", "Oportunidad " + marker,
                "amount", 1250.50,
                "expectedCloseDate", "2027-01-15"
        ), 200);
        JsonNode convertedLead = byField(converted.path("leads"), "id", leadId);
        assertThat(convertedLead.path("status").asText()).isEqualTo("convertido");
        assertThat(convertedLead.path("convertedAccountId").asText()).isEqualTo(accountId);
        assertThat(convertedLead.path("convertedContactId").asText()).isEqualTo(contact.path("id").asText());
        String opportunityId = convertedLead.path("convertedOpportunityId").asText();
        assertThat(opportunityId).isNotBlank();
        JsonNode opportunity = byField(converted.path("opportunities"), "id", opportunityId);
        assertThat(opportunity.path("stage").asText()).isEqualTo("nuevo");
        assertThat(opportunity.path("amount").decimalValue()).isEqualByComparingTo("1250.50");
        assertThat(opportunity.path("accountId").asText()).isEqualTo(accountId);
        assertThat(opportunity.path("contactId").asText()).isEqualTo(contact.path("id").asText());

        // La conversión es idempotente: repetirla no crea otra oportunidad.
        long opportunitiesBefore = converted.path("opportunities").size();
        JsonNode repeated = postJson("/api/crm/leads/" + leadId + "/convert", owner, Map.of(), 200);
        assertThat(repeated.path("opportunities").size()).isEqualTo(opportunitiesBefore);

        // Un lector no puede registrar notas.
        patchRole(owner, anaId, "lector");
        String ana = login("ana@estudionorte.mx", "tum2026");
        postJson("/api/crm/notes", ana, Map.of(
                "targetType", "cuenta", "targetId", accountId, "body", "No autorizada"
        ), 403);
        patchRole(owner, anaId, "vendedor");

        // Una cuenta con oportunidades no se elimina por accidente.
        mockMvc.perform(delete("/api/crm/accounts/" + accountId).header("Authorization", bearer(owner)))
                .andExpect(status().isConflict());
    }

    @Test
    void crmOpportunityWonCreatesProjectOnlyOnceAndTracksStages() throws Exception {
        String owner = login("lucia@estudionorte.mx", "tum2026");
        JsonNode crm = ensureCrmEnabled(owner);
        String marker = suffix();
        String accountName = "Cuenta ganada " + marker;
        JsonNode afterAccount = postJson("/api/crm/accounts", owner, Map.of("name", accountName), 201);
        JsonNode account = byField(afterAccount.path("accounts"), "name", accountName);
        String accountId = account.path("id").asText();

        JsonNode afterOpp = postJson("/api/crm/opportunities", owner, Map.of(
                "accountId", accountId,
                "name", "Oportunidad ganada " + marker,
                "description", "Debería convertirse en proyecto",
                "amount", 15000,
                "currency", "MXN",
                "expectedCloseDate", "2027-02-01",
                "source", "Prueba"
        ), 201);
        JsonNode opportunity = byField(afterOpp.path("opportunities"), "name", "Oportunidad ganada " + marker);
        String opportunityId = opportunity.path("id").asText();

        Map<String, Object> update = opportunityBody(opportunity);
        update.put("stage", "calificado");
        update.put("probability", 30);
        JsonNode qualified = putJson("/api/crm/opportunities/" + opportunityId, owner, update);
        JsonNode qualifiedOpportunity = byField(qualified.path("opportunities"), "id", opportunityId);
        assertThat(qualifiedOpportunity.path("stage").asText()).isEqualTo("calificado");
        assertThat(qualifiedOpportunity.path("probability").asInt()).isEqualTo(30);
        assertThat(qualifiedOpportunity.path("projectId").isNull()).isTrue();

        int projectsBefore = crm.path("projects").isMissingNode()
                ? getJson("/api/bootstrap", owner).path("projects").size()
                : getJson("/api/bootstrap", owner).path("projects").size();
        update.put("stage", "ganada");
        update.put("probability", 100);
        JsonNode won = putJson("/api/crm/opportunities/" + opportunityId, owner, update);
        JsonNode wonOpportunity = byField(won.path("opportunities"), "id", opportunityId);
        assertThat(wonOpportunity.path("stage").asText()).isEqualTo("ganada");
        assertThat(wonOpportunity.path("probability").asInt()).isEqualTo(100);
        assertThat(wonOpportunity.path("wonAt").isNull()).isFalse();
        String projectId = wonOpportunity.path("projectId").asText();
        assertThat(projectId).isNotBlank();
        JsonNode bootstrapAfterWin = getJson("/api/bootstrap", owner);
        assertThat(bootstrapAfterWin.path("projects").size()).isEqualTo(projectsBefore + 1);
        assertThat(bootstrapAfterWin.path("projects").findValues("id").toString()).contains(projectId);
        assertThat(won.path("movements").findValues("toStage").toString()).contains("calificado").contains("ganada");

        // Repetir el guardado con la misma etapa no crea otro proyecto.
        JsonNode repeated = putJson("/api/crm/opportunities/" + opportunityId, owner, update);
        JsonNode repeatedOpportunity = byField(repeated.path("opportunities"), "id", opportunityId);
        assertThat(repeatedOpportunity.path("projectId").asText()).isEqualTo(projectId);
        assertThat(getJson("/api/bootstrap", owner).path("projects").size()).isEqualTo(projectsBefore + 1);

        // Perdida conserva su motivo y probabilidad 0, sin crear proyecto.
        JsonNode lostAfter = postJson("/api/crm/opportunities", owner, Map.of(
                "accountId", accountId,
                "name", "Oportunidad perdida " + marker,
                "amount", 500
        ), 201);
        JsonNode lost = byField(lostAfter.path("opportunities"), "name", "Oportunidad perdida " + marker);
        Map<String, Object> lostBody = opportunityBody(lost);
        lostBody.put("stage", "perdida");
        lostBody.put("lostReason", "Presupuesto insuficiente");
        JsonNode lostUpdated = putJson("/api/crm/opportunities/" + lost.path("id").asText(), owner, lostBody);
        JsonNode lostOpportunity = byField(lostUpdated.path("opportunities"), "id", lost.path("id").asText());
        assertThat(lostOpportunity.path("probability").asInt()).isZero();
        assertThat(lostOpportunity.path("lostAt").isNull()).isFalse();
        assertThat(lostOpportunity.path("lostReason").asText()).isEqualTo("Presupuesto insuficiente");
        assertThat(lostOpportunity.path("projectId").isNull()).isTrue();

        // Validación de importe negativo y de cuenta inexistente.
        Map<String, Object> invalid = new LinkedHashMap<>();
        invalid.put("accountId", accountId);
        invalid.put("name", "Importe inválido");
        invalid.put("amount", -1);
        postJson("/api/crm/opportunities", owner, invalid, 400);
        postJson("/api/crm/opportunities", owner, Map.of(
                "accountId", UUID.randomUUID().toString(),
                "name", "Cuenta inexistente",
                "amount", 10
        ), 404);
    }

    private JsonNode ensureCrmEnabled(String token) throws Exception {
        JsonNode crm = getJson("/api/crm", token);
        if (!crm.path("enabled").asBoolean()) {
            crm = patchJson("/api/crm/settings", token, Map.of("enabled", true), 200);
        }
        return crm;
    }

    private Map<String, Object> opportunityBody(JsonNode opportunity) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("accountId", opportunity.path("accountId").asText());
        body.put("contactId", opportunity.path("contactId").isNull() ? null : opportunity.path("contactId").asText());
        body.put("name", opportunity.path("name").asText());
        body.put("description", opportunity.path("description").asText());
        body.put("stage", opportunity.path("stage").asText());
        body.put("amount", opportunity.path("amount").decimalValue());
        body.put("currency", opportunity.path("currency").asText());
        body.put("probability", opportunity.path("probability").asInt());
        body.put("expectedCloseDate", opportunity.path("expectedCloseDate").isNull() ? null : opportunity.path("expectedCloseDate").asText());
        body.put("source", opportunity.path("source").asText());
        body.put("ownerId", opportunity.path("ownerId").isNull() ? null : opportunity.path("ownerId").asText());
        body.put("lostReason", opportunity.path("lostReason").asText());
        return body;
    }

    private String memberId(String token, String email) throws Exception {
        for (JsonNode member : getJson("/api/bootstrap", token).path("members")) {
            if (email.equals(member.path("email").asText())) return member.path("id").asText();
        }
        throw new AssertionError("No existe el miembro " + email);
    }

    private void patchRole(String ownerToken, String userId, String role) throws Exception {
        patchJson("/api/crm/members/" + userId, ownerToken, Map.of("role", role), 200);
    }

    private JsonNode byField(JsonNode array, String field, String value) {
        for (JsonNode item : array) {
            if (value.equals(item.path(field).asText())) return item;
        }
        throw new AssertionError("No se encontró " + field + "=" + value);
    }

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).path("token").asText();
    }

    private JsonNode getJson(String path, String token) throws Exception {
        MvcResult result = mockMvc.perform(get(path).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn();
        return read(result);
    }

    private JsonNode postJson(String path, String token, Object body, int expectedStatus) throws Exception {
        var request = post(path).header("Authorization", bearer(token));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        return read(mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn());
    }

    private JsonNode putJson(String path, String token, Object body) throws Exception {
        return read(mockMvc.perform(put(path)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn());
    }

    private JsonNode patchJson(String path, String token, Object body, int expectedStatus) throws Exception {
        return read(mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(path)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().is(expectedStatus))
                .andReturn());
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}

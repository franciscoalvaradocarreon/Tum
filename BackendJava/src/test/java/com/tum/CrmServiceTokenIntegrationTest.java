package com.tum;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tum.crm.CrmServiceToken;
import com.tum.crm.CrmServiceTokenAuditRepository;
import com.tum.crm.CrmServiceTokenRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CrmServiceTokenIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CrmServiceTokenRepository tokenRepository;

    @Autowired
    private CrmServiceTokenAuditRepository auditRepository;

    @Test
    void readTokenOnlyReadsCrmAndCannotTouchOtherSurfacesOrAdministerTokens() throws Exception {
        String owner = login("lucia@estudionorte.mx", "tum2026");
        ensureCrmEnabled(owner);
        String name = "Agente lectura " + suffix();

        JsonNode created = postJson("/api/crm/service-tokens", owner, Map.of(
                "name", name,
                "scopes", List.of("crm:read")
        ), 201);
        String raw = created.path("token").asText();
        JsonNode view = created.path("serviceToken");
        String id = view.path("id").asText();

        assertThat(raw).startsWith("tum_svc_");
        assertThat(view.path("scopes").toString()).contains("crm:read").doesNotContain("crm:write");
        assertThat(view.path("active").asBoolean()).isTrue();
        assertThat(view.has("tokenHash")).isFalse();

        JsonNode listed = getJson("/api/crm/service-tokens", owner);
        assertThat(listed.toString()).contains(name).doesNotContain(raw);
        assertThat(byField(listed, "id", id).path("lastUsedAt").isNull()).isTrue();

        // El hash en base de datos no es el token en claro.
        CrmServiceToken stored = tokenRepository.findById(UUID.fromString(id)).orElseThrow();
        assertThat(stored.getTokenHash()).hasSize(64).isNotEqualTo(raw).doesNotContain(raw);
        assertThat(stored.getScopes()).isEqualTo("crm:read");

        JsonNode crm = getJson("/api/crm", raw);
        assertThat(crm.path("enabled").asBoolean()).isTrue();
        assertThat(crm.path("role").asText()).isEqualTo("lector");
        assertThat(auditRepository.findAllByTokenIdOrderByOccurredAtDesc(UUID.fromString(id)))
                .anyMatch(audit -> "GET".equals(audit.getMethod())
                        && "/api/crm".equals(audit.getPath())
                        && audit.getStatus() == 200);

        // Lectura sí, escritura y administración no.
        postJson("/api/crm/accounts", raw, Map.of("name", "Cuenta no permitida " + suffix()), 403);
        patchJson("/api/crm/settings", raw, Map.of("enabled", false), 403);
        assertThat(auditRepository.findAllByTokenIdOrderByOccurredAtDesc(UUID.fromString(id)))
                .anyMatch(audit -> "POST".equals(audit.getMethod())
                        && "/api/crm/accounts".equals(audit.getPath())
                        && audit.getStatus() == 403);

        // El token tiene alcance únicamente CRM: no puede entrar a bootstrap ni a la
        // administración de tokens (esa ruta exige sesión humana).
        mockMvc.perform(get("/api/bootstrap").header("Authorization", bearer(raw)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/crm/service-tokens").header("Authorization", bearer(raw)))
                .andExpect(status().isUnauthorized());

        JsonNode afterUse = getJson("/api/crm/service-tokens", owner);
        assertThat(byField(afterUse, "id", id).path("lastUsedAt").isNull()).isFalse();
    }

    @Test
    void writeTokenCanCreateButCannotDeleteOrAdminister() throws Exception {
        String owner = login("lucia@estudionorte.mx", "tum2026");
        ensureCrmEnabled(owner);
        String suffix = suffix();
        String accountName = "Cliente agente " + suffix;

        // Escribir implica leer; el servidor agrega crm:read.
        JsonNode created = postJson("/api/crm/service-tokens", owner, Map.of(
                "name", "Agente comercial " + suffix,
                "scopes", List.of("crm:write")
        ), 201);
        String raw = created.path("token").asText();
        assertThat(created.path("serviceToken").path("scopes").toString())
                .contains("crm:read").contains("crm:write");

        assertThat(getJson("/api/crm", raw).path("role").asText()).isEqualTo("vendedor");

        JsonNode afterAccount = postJson("/api/crm/accounts", raw, Map.of(
                "name", accountName,
                "description", "Creado por token de servicio"
        ), 201);
        String accountId = byField(afterAccount.path("accounts"), "name", accountName).path("id").asText();
        assertThat(accountId).isNotBlank();

        String noteBody = "Nota creada por agente " + suffix;
        JsonNode afterNote = postJson("/api/crm/notes", raw, Map.of(
                "targetType", "cuenta",
                "targetId", accountId,
                "body", noteBody
        ), 200);
        String noteId = byField(afterNote.path("notes"), "body", noteBody).path("id").asText();

        // Un token de servicio no borra ni siquiera sus propias notas.
        mockMvc.perform(delete("/api/crm/notes/" + noteId).header("Authorization", bearer(raw)))
                .andExpect(status().isForbidden());
        // Tampoco borra cuentas ni cambia ajustes o accesos.
        mockMvc.perform(delete("/api/crm/accounts/" + accountId).header("Authorization", bearer(raw)))
                .andExpect(status().isForbidden());
        patchJson("/api/crm/settings", raw, Map.of("enabled", false), 403);
        mockMvc.perform(get("/api/crm/service-tokens").header("Authorization", bearer(raw)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/bootstrap").header("Authorization", bearer(raw)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void revokedExpiredOrTamperedTokensStopWorkingAndOnlyOwnerManagesThem() throws Exception {
        String owner = login("lucia@estudionorte.mx", "tum2026");
        ensureCrmEnabled(owner);

        JsonNode first = postJson("/api/crm/service-tokens", owner, Map.of(
                "name", "Agente revocable " + suffix(),
                "scopes", List.of("crm:read")
        ), 201);
        String firstRaw = first.path("token").asText();
        String firstId = first.path("serviceToken").path("id").asText();
        assertThat(getJson("/api/crm", firstRaw).path("role").asText()).isEqualTo("lector");

        // Un usuario que no es propietario no crea ni revoca tokens.
        String ana = login("ana@estudionorte.mx", "tum2026");
        postJson("/api/crm/service-tokens", ana, Map.of(
                "name", "Intento ajeno", "scopes", List.of("crm:read")
        ), 403);
        mockMvc.perform(delete("/api/crm/service-tokens/" + firstId).header("Authorization", bearer(ana)))
                .andExpect(status().isForbidden());

        // Revocar invalida de inmediato.
        MvcResult revoked = mockMvc.perform(delete("/api/crm/service-tokens/" + firstId)
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode revokedView = read(revoked);
        assertThat(revokedView.path("active").asBoolean()).isFalse();
        assertThat(revokedView.path("revokedAt").isNull()).isFalse();
        mockMvc.perform(get("/api/crm").header("Authorization", bearer(firstRaw)))
                .andExpect(status().isUnauthorized());

        // Token caducado por reloj del servidor.
        JsonNode second = postJson("/api/crm/service-tokens", owner, Map.of(
                "name", "Agente caducado " + suffix(),
                "scopes", List.of("crm:read")
        ), 201);
        String secondRaw = second.path("token").asText();
        UUID secondId = UUID.fromString(second.path("serviceToken").path("id").asText());
        CrmServiceToken stored = tokenRepository.findById(secondId).orElseThrow();
        stored.setExpiresAt(Instant.now().minusSeconds(60));
        tokenRepository.save(stored);
        mockMvc.perform(get("/api/crm").header("Authorization", bearer(secondRaw)))
                .andExpect(status().isUnauthorized());

        // Token con el secreto alterado.
        String tampered = secondRaw.substring(0, secondRaw.length() - 1)
                + (secondRaw.endsWith("A") ? "B" : "A");
        mockMvc.perform(get("/api/crm").header("Authorization", bearer(tampered)))
                .andExpect(status().isUnauthorized());

        // Permisos y nombre se validan.
        JsonNode invalidScopes = postJson("/api/crm/service-tokens", owner, Map.of(
                "name", "Alcance inválido",
                "scopes", List.of("admin:todo")
        ), 400);
        assertThat(invalidScopes.path("error").asText()).contains("Permiso no válido");
        postJson("/api/crm/service-tokens", owner, Map.of(
                "name", "   ",
                "scopes", List.of("crm:read")
        ), 400);

        // La lista muestra ambos estados y nunca devuelve valores en claro.
        JsonNode listed = getJson("/api/crm/service-tokens", owner);
        assertThat(byField(listed, "id", firstId).path("active").asBoolean()).isFalse();
        String secondIdText = secondId.toString();
        assertThat(byField(listed, "id", secondIdText).path("revokedAt").isNull()).isTrue();
        assertThat(byField(listed, "id", secondIdText).path("active").asBoolean()).isFalse();
        assertThat(listed.toString()).doesNotContain(firstRaw).doesNotContain(secondRaw);
    }

    private JsonNode ensureCrmEnabled(String token) throws Exception {
        JsonNode crm = getJson("/api/crm", token);
        if (!crm.path("enabled").asBoolean()) {
            crm = patchJson("/api/crm/settings", token, Map.of("enabled", true), 200);
        }
        return crm;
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

    private JsonNode patchJson(String path, String token, Object body, int expectedStatus) throws Exception {
        return read(mockMvc.perform(patch(path)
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

package com.tum;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tum.auth.LoginAttemptService;
import com.tum.auth.Totp;
import com.tum.common.ApiException;
import com.tum.ratelimit.ApiRateLimitService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.mock.web.MockMultipartFile;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private LoginAttemptService loginAttemptService;

    @Autowired
    private ApiRateLimitService apiRateLimitService;

    @Test
    void generalRateLimitIsSharedAndBlocksAfterTheLimit() {
        String key = "test:" + UUID.randomUUID();
        apiRateLimitService.check(key, 2, 60);
        apiRateLimitService.check(key, 2, 60);
        assertThatThrownBy(() -> apiRateLimitService.check(key, 2, 60))
                .isInstanceOf(ApiException.class)
                .satisfies(error -> assertThat(((ApiException) error).getStatus().value()).isEqualTo(429));
    }

    @Test
    void loginAttemptsPersistInTheSharedDatabase() {
        String email = "rate-" + UUID.randomUUID() + "@example.com";
        String ip = "198.51.100.42";
        for (int attempt = 0; attempt < 5; attempt++) {
            loginAttemptService.failure(email, ip);
        }
        assertThatThrownBy(() -> loginAttemptService.check(email, ip))
                .isInstanceOf(ApiException.class)
                .satisfies(error -> assertThat(((ApiException) error).getStatus().value()).isEqualTo(429));
        loginAttemptService.success(email, ip);
        loginAttemptService.check(email, ip);
    }

    @Test
    void sqlInjectionPayloadsDoNotBypassAuthOrBreakPersistence() throws Exception {
        String payload = "' OR 1=1 --";
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "sql-probe-" + UUID.randomUUID() + "@example.com",
                                "password", payload
                        ))))
                .andExpect(status().isUnauthorized());

        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);
        String projectId = project(data, "ATL").path("id").asText();

        mockMvc.perform(post("/api/projects")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "key", "X' OR 1=1--",
                                "name", "Proyecto inyectado",
                                "description", payload,
                                "boardType", "scrum"
                        ))))
                .andExpect(status().isBadRequest());

        Map<String, Object> issue = issueBody(projectId, "'; DROP TABLE issues; --", "task");
        issue.put("description", payload + " <script>window.__xss=1</script>");
        JsonNode created = postJson("/api/issues", token, issue, 201);
        String key = created.path("issueKey").asText();
        JsonNode stored = issue(created, key);
        assertThat(stored.path("title").asText()).contains("DROP TABLE");
        assertThat(stored.path("description").asText()).contains("<script>");

        JsonNode after = getJson("/api/bootstrap", token);
        assertThat(after.path("issues").size()).isGreaterThanOrEqualTo(52);
        assertThat(after.path("projects").size()).isGreaterThanOrEqualTo(3);
    }

    @Test
    void cookieOnlyRequestsCannotPerformCsrfAndCrossOriginPreflightIsRejected() throws Exception {
        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "lucia@estudionorte.mx",
                                "password", "tum2026"
                        ))))
                .andExpect(status().isOk())
                .andExpect(header().doesNotExist("Set-Cookie"))
                .andReturn();

        JsonNode data = objectMapper.readTree(login.getResponse().getContentAsString());
        String projectId = project(data.path("data"), "ATL").path("id").asText();

        mockMvc.perform(post("/api/issues")
                        .cookie(new jakarta.servlet.http.Cookie("JSESSIONID", "stolen-session"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(issueBody(projectId, "CSRF", "task"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(options("/api/issues")
                        .header("Origin", "https://evil.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test
    void mfaSetupLoginAndRecoveryCodesWork() throws Exception {
        String email = "mfa-" + UUID.randomUUID() + "@example.com";
        postJson("/api/auth/register", null, Map.of(
                "name", "MFA Test", "email", email, "password", "TumMfa2026!"
        ), 201);
        String token = login(email, "TumMfa2026!");

        JsonNode setup = read(mockMvc.perform(post("/api/auth/mfa/setup")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn());
        String secret = setup.path("secret").asText();
        assertThat(secret).isNotBlank();

        JsonNode enabled = postJson(
                "/api/auth/mfa/enable", token, Map.of("code", Totp.codeForTest(secret)), 200
        );
        assertThat(enabled.path("recoveryCodes").size()).isEqualTo(8);

        JsonNode login = postJson("/api/auth/login", null, Map.of(
                "email", email, "password", "TumMfa2026!"
        ), 200);
        assertThat(login.path("mfaRequired").asBoolean()).isTrue();
        String challenge = login.path("mfaToken").asText();
        assertThat(challenge).isNotBlank();

        postJson("/api/auth/mfa/login", null, Map.of("mfaToken", challenge, "code", "000000"), 401);
        JsonNode authenticated = postJson(
                "/api/auth/mfa/login",
                null,
                Map.of("mfaToken", challenge, "code", Totp.codeForTest(secret)),
                200
        );
        assertThat(authenticated.path("data").path("user").path("mfaEnabled").asBoolean()).isTrue();
    }

    @Test
    void malwareLikeAttachmentsAreRejected() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        JsonNode created = postJson(
                "/api/issues",
                token,
                issueBody(project.path("id").asText(), "Adjunto malware", "task"),
                201
        );
        String issueId = issue(created, created.path("issueKey").asText()).path("id").asText();
        String eicar = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
        MockMultipartFile file = new MockMultipartFile(
                "file", "eicar.txt", "text/plain", eicar.getBytes(java.nio.charset.StandardCharsets.US_ASCII)
        );
        mockMvc.perform(multipart("/api/issues/" + issueId + "/attachments")
                        .file(file)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void apiIncludesDefensiveSecurityHeaders() throws Exception {
        mockMvc.perform(get("/api/version"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Security-Policy", org.hamcrest.Matchers.containsString("default-src 'self'")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"));
    }

    @Test
    void loginAndBootstrapReturnProjectRoles() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);

        assertThat(data.path("projects").size()).isGreaterThanOrEqualTo(3);
        assertThat(data.path("members").size()).isGreaterThanOrEqualTo(6);
        assertThat(data.path("issues").size()).isGreaterThanOrEqualTo(52);

        JsonNode atlas = project(data, "ATL");
        assertThat(atlas.path("role").asText()).isEqualTo("manager");
        assertThat(atlas.path("members").size()).isGreaterThanOrEqualTo(6);
    }

    @Test
    void memberCannotEditUntilInvitedAndCannotManageTeam() throws Exception {
        String managerToken = login("lucia@estudionorte.mx", "tum2026");
        JsonNode managerData = getJson("/api/bootstrap", managerToken);
        String atlasId = project(managerData, "ATL").path("id").asText();

        String email = "persona-" + UUID.randomUUID() + "@estudionorte.mx";
        JsonNode registration = read(mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Persona de prueba",
                                "email", email,
                                "password", "prueba2026"
                        ))))
                .andExpect(status().isCreated())
                .andReturn());

        String userToken = registration.path("token").asText();
        String userId = registration.path("data").path("user").path("id").asText();
        JsonNode beforeInvite = getJson("/api/bootstrap", userToken);
        assertThat(project(beforeInvite, "ATL").path("role").isNull()).isTrue();

        String issueBody = objectMapper.writeValueAsString(Map.of(
                "projectId", atlasId,
                "title", "Sin acceso",
                "description", "",
                "type", "task",
                "priority", "low",
                "points", 1,
                "labels", new String[0],
                "status", "backlog"
        ));
        mockMvc.perform(post("/api/issues").header("Authorization", bearer(userToken))
                        .contentType(MediaType.APPLICATION_JSON).content(issueBody))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/projects/" + atlasId + "/members")
                        .header("Authorization", bearer(managerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("userId", userId, "role", "member"))))
                .andExpect(status().isOk());

        JsonNode afterInvite = getJson("/api/bootstrap", userToken);
        assertThat(project(afterInvite, "ATL").path("role").asText()).isEqualTo("member");

        mockMvc.perform(post("/api/issues").header("Authorization", bearer(userToken))
                        .contentType(MediaType.APPLICATION_JSON).content(issueBody))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/projects/" + atlasId + "/members")
                        .header("Authorization", bearer(userToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("userId", userId, "role", "manager"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/projects/" + atlasId + "/members/" + userId)
                        .header("Authorization", bearer(managerToken)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/bootstrap").header("Authorization", bearer(userToken)))
                .andExpect(status().isOk());
    }

    @Test
    void managerCanChangeRoleButNotRemoveLastManager() throws Exception {
        String managerToken = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", managerToken);
        String atlasId = project(data, "ATL").path("id").asText();

        String email = "manager-" + UUID.randomUUID() + "@estudionorte.mx";
        JsonNode registration = read(mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Manager de prueba",
                                "email", email,
                                "password", "prueba2026"
                        ))))
                .andExpect(status().isCreated())
                .andReturn());
        String userId = registration.path("data").path("user").path("id").asText();

        mockMvc.perform(post("/api/projects/" + atlasId + "/members")
                        .header("Authorization", bearer(managerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("userId", userId, "role", "member"))))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/projects/" + atlasId + "/members/" + userId)
                        .header("Authorization", bearer(managerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "manager"))))
                .andExpect(status().isOk());

        JsonNode afterPromotion = getJson("/api/bootstrap", managerToken);
        assertThat(project(afterPromotion, "ATL").path("members").findValues("userId"))
                .containsAnyOf(objectMapper.getNodeFactory().textNode(userId));
        assertThat(project(afterPromotion, "ATL").path("role").asText()).isEqualTo("manager");
    }

    @Test
    void managerCannotRemoveTheLastManager() throws Exception {
        String managerToken = login("ana@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", managerToken);
        String nexoId = project(data, "NEX").path("id").asText();
        String managerId = data.path("user").path("id").asText();

        mockMvc.perform(delete("/api/projects/" + nexoId + "/members/" + managerId)
                        .header("Authorization", bearer(managerToken)))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsInvalidCredentialsAndAnonymousRequests() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "lucia@estudionorte.mx",
                                "password", "incorrecta"
                        ))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/bootstrap")).andExpect(status().isUnauthorized());
    }

    @Test
    void phaseOneCreatesProjectsHierarchyLinksAndHistory() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        String key = "F" + String.valueOf(System.currentTimeMillis()).substring(8);

        JsonNode createdProject = postJson("/api/projects", token, Map.of(
                "key", key,
                "name", "Proyecto fase uno",
                "description", "Pruebas de jerarquÃ­a",
                "leadId", getJson("/api/bootstrap", token).path("user").path("id").asText()
        ), 201);
        JsonNode project = project(createdProject, key);
        String projectId = project.path("id").asText();
        assertThat(project.path("archived").asBoolean()).isFalse();

        JsonNode updatedProject = patchJson("/api/projects/" + projectId, token, Map.of(
                "name", "Proyecto fase uno editado",
                "description", "Actualizado",
                "leadId", getJson("/api/bootstrap", token).path("user").path("id").asText()
        ));
        assertThat(project(updatedProject, key).path("name").asText()).isEqualTo("Proyecto fase uno editado");

        JsonNode archived = postJson("/api/projects/" + projectId + "/archive", token, null, 200);
        assertThat(project(archived, key).path("archived").asBoolean()).isTrue();
        JsonNode restored = postJson("/api/projects/" + projectId + "/unarchive", token, null, 200);
        assertThat(project(restored, key).path("archived").asBoolean()).isFalse();

        Map<String, Object> epicBody = issueBody(projectId, "Epica de prueba", "epic");
        JsonNode epicResponse = postJson("/api/issues", token, epicBody, 201);
        JsonNode epic = issue(epicResponse, epicResponse.path("issueKey").asText());

        Map<String, Object> storyBody = issueBody(projectId, "Historia de prueba", "story");
        storyBody.put("epicId", epic.path("id").asText());
        storyBody.put("points", 3);
        JsonNode storyResponse = postJson("/api/issues", token, storyBody, 201);
        JsonNode story = issue(storyResponse, storyResponse.path("issueKey").asText());
        assertThat(story.path("epicId").asText()).isEqualTo(epic.path("id").asText());

        Map<String, Object> subtaskBody = issueBody(projectId, "Subtarea de prueba", "subtask");
        subtaskBody.put("parentId", story.path("id").asText());
        JsonNode subtaskResponse = postJson("/api/issues", token, subtaskBody, 201);
        JsonNode subtask = issue(subtaskResponse, subtaskResponse.path("issueKey").asText());
        assertThat(subtask.path("parentId").asText()).isEqualTo(story.path("id").asText());

        JsonNode linked = postJson(
                "/api/issues/" + story.path("id").asText() + "/links",
                token,
                Map.of("targetId", epic.path("id").asText(), "type", "relates"),
                200
        );
        assertThat(linked.path("links").toString()).contains(story.path("id").asText());

        Map<String, Object> updateBody = new java.util.LinkedHashMap<>();
        updateBody.put("title", "Historia de prueba editada");
        updateBody.put("description", "Con historial");
        updateBody.put("type", "story");
        updateBody.put("priority", "high");
        updateBody.put("assigneeId", null);
        updateBody.put("points", 2);
        updateBody.put("sprintId", null);
        updateBody.put("epicId", epic.path("id").asText());
        updateBody.put("parentId", null);
        updateBody.put("labels", java.util.List.of("prueba"));
        updateBody.put("status", "backlog");
        JsonNode updated = putJson("/api/issues/" + story.path("id").asText(), token, updateBody);
        assertThat(updated.path("history").toString()).contains("Historia de prueba editada");

        JsonNode cloned = postJson("/api/issues/" + story.path("id").asText() + "/clone", token, null, 201);
        assertThat(cloned.path("issueKey").asText()).isNotEqualTo(story.path("key").asText());
        assertThat(issue(cloned, cloned.path("issueKey").asText()).path("title").asText())
                .contains("(copia)");
    }

    private Map<String, Object> issueBody(String projectId, String title, String type) {
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("projectId", projectId);
        body.put("title", title);
        body.put("description", "");
        body.put("type", type);
        body.put("priority", "medium");
        body.put("assigneeId", null);
        body.put("points", type.equals("epic") ? 0 : 1);
        body.put("sprintId", null);
        body.put("epicId", null);
        body.put("parentId", null);
        body.put("labels", java.util.List.of());
        body.put("status", "backlog");
        return body;
    }

    @Test
    void phaseTwoConfiguresColumnsBoardTypeAndWip() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);
        JsonNode atlas = project(data, "ATL");
        String projectId = atlas.path("id").asText();
        assertThat(atlas.path("boardType").asText()).isEqualTo("scrum");
        assertThat(atlas.path("statuses").size()).isEqualTo(5);

        JsonNode withStatus = postJson(
                "/api/projects/" + projectId + "/statuses",
                token,
                Map.of("name", "QA de prueba", "legacyStatus", "review", "wipLimit", 1),
                201
        );
        JsonNode qa = column(project(withStatus, "ATL"), "QA de prueba");
        assertThat(qa.path("wipLimit").asInt()).isEqualTo(1);

        JsonNode updated = patchJson(
                "/api/projects/" + projectId + "/statuses/" + qa.path("id").asText(),
                token,
                Map.of("name", "QA editada", "legacyStatus", "review", "wipLimit", 1)
        );
        assertThat(column(project(updated, "ATL"), "QA editada").path("name").asText()).isEqualTo("QA editada");

        JsonNode kanban = patchJson("/api/projects/" + projectId, token, Map.of(
                "name", atlas.path("name").asText(),
                "description", atlas.path("description").asText(),
                "leadId", atlas.path("leadId").asText(),
                "boardType", "kanban"
        ));
        assertThat(project(kanban, "ATL").path("boardType").asText()).isEqualTo("kanban");

        String qaId = qa.path("id").asText();
        Map<String, Object> issueBody = issueBody(projectId, "Tarea WIP uno", "story");
        issueBody.put("columnId", qaId);
        postJson("/api/issues", token, issueBody, 201);

        Map<String, Object> secondBody = issueBody(projectId, "Tarea WIP dos", "story");
        secondBody.put("columnId", qaId);
        postJson("/api/issues", token, secondBody, 409);

        mockMvc.perform(delete("/api/projects/" + projectId + "/statuses/" + qaId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isConflict());
    }

    @Test
    void phaseTwoClosesPlanningAndTransitions() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);
        String key = "P" + String.valueOf(System.currentTimeMillis()).substring(8);
        JsonNode createdProject = postJson("/api/projects", token, Map.of(
                "key", key,
                "name", "Proyecto planificación",
                "description", "Cierre de fase dos",
                "leadId", data.path("user").path("id").asText(),
                "boardType", "scrum"
        ), 201);
        JsonNode project = project(createdProject, key);
        String projectId = project.path("id").asText();
        assertThat(project.path("versions").size()).isZero();
        assertThat(project.path("components").size()).isZero();

        JsonNode withVersion = postJson("/api/projects/" + projectId + "/versions", token, Map.of(
                "name", "v1.0",
                "description", "Primera entrega",
                "startDate", "2026-12-01",
                "releaseDate", "2026-12-15",
                "released", false
        ), 201);
        JsonNode version = project(withVersion, key).path("versions").get(0);
        assertThat(version.path("name").asText()).isEqualTo("v1.0");

        JsonNode withComponent = postJson("/api/projects/" + projectId + "/components", token, Map.of(
                "name", "Facturación",
                "description", ""
        ), 201);
        JsonNode component = project(withComponent, key).path("components").get(0);

        JsonNode firstStatus = project(withComponent, key).path("statuses").get(0);
        JsonNode secondStatus = project(withComponent, key).path("statuses").get(1);
        JsonNode thirdStatus = project(withComponent, key).path("statuses").get(2);

        Map<String, Object> issueBody = issueBody(projectId, "Tarea planificada", "story");
        issueBody.put("versionId", version.path("id").asText());
        issueBody.put("componentId", component.path("id").asText());
        issueBody.put("columnId", firstStatus.path("id").asText());
        JsonNode issueResponse = postJson("/api/issues", token, issueBody, 201);
        JsonNode issue = issue(issueResponse, issueResponse.path("issueKey").asText());
        assertThat(issue.path("versionId").asText()).isEqualTo(version.path("id").asText());
        assertThat(issue.path("componentId").asText()).isEqualTo(component.path("id").asText());

        putJson("/api/projects/" + projectId + "/transitions", token, Map.of(
                "transitions",
                java.util.List.of(Map.of(
                        "fromStatusId", firstStatus.path("id").asText(),
                        "toStatusId", secondStatus.path("id").asText()
                ))
        ));

        Map<String, Object> blockedMove = new java.util.LinkedHashMap<>();
        blockedMove.put("sprintId", null);
        blockedMove.put("status", null);
        blockedMove.put("columnId", thirdStatus.path("id").asText());
        postJson("/api/issues/" + issue.path("id").asText() + "/move", token, blockedMove, 409);

        Map<String, Object> allowedMove = new java.util.LinkedHashMap<>();
        allowedMove.put("sprintId", null);
        allowedMove.put("status", null);
        allowedMove.put("columnId", secondStatus.path("id").asText());
        JsonNode moved = postJson("/api/issues/" + issue.path("id").asText() + "/move", token, allowedMove, 200);
        assertThat(moved.path("issues").toString()).contains(secondStatus.path("id").asText());
    }

    @Test
    void movingIssueToImplementedColumnWorks() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);
        String key = "I" + String.valueOf(System.currentTimeMillis()).substring(8);
        JsonNode createdProject = postJson("/api/projects", token, Map.of(
                "key", key,
                "name", "Proyecto implementada",
                "description", "Prueba de estado Implementada",
                "leadId", data.path("user").path("id").asText(),
                "boardType", "kanban"
        ), 201);
        JsonNode project = project(createdProject, key);
        String projectId = project.path("id").asText();
        JsonNode firstStatus = project.path("statuses").get(0);
        JsonNode implementedStatus = column(project, "Implementada");

        Map<String, Object> issueBody = issueBody(projectId, "Tarea implementada", "task");
        issueBody.put("columnId", firstStatus.path("id").asText());
        JsonNode issueResponse = postJson("/api/issues", token, issueBody, 201);
        JsonNode issue = issue(issueResponse, issueResponse.path("issueKey").asText());

        Map<String, Object> implementedMove = new java.util.LinkedHashMap<>();
        implementedMove.put("sprintId", null);
        implementedMove.put("status", "implemented");
        implementedMove.put("columnId", implementedStatus.path("id").asText());
        postJson(
                "/api/issues/" + issue.path("id").asText() + "/move",
                token,
                implementedMove,
                200
        );
        JsonNode refreshed = getJson("/api/bootstrap", token);
        JsonNode movedIssue = issue(refreshed, issue.path("key").asText());
        assertThat(movedIssue.path("status").asText()).isEqualTo("implemented");
        assertThat(movedIssue.path("columnId").asText()).isEqualTo(implementedStatus.path("id").asText());
        assertThat(movedIssue.path("resolvedAt").isNull()).isFalse();
    }

    @Test
    void phaseThreeCollaborationAndAccounts() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);
        JsonNode project = project(data, "ATL");
        String projectId = project.path("id").asText();
        String anaToken = login("ana@estudionorte.mx", "tum2026");
        JsonNode anaData = getJson("/api/bootstrap", anaToken);
        JsonNode ana = anaData.path("user");
        int typesBefore = project.path("issueTypes").size();

        JsonNode withType = postJson("/api/projects/" + projectId + "/issue-types", token, Map.of(
                "name", "Mejora",
                "baseType", "story"
        ), 201);
        JsonNode customType = project(withType, "ATL").path("issueTypes").get(typesBefore);

        Map<String, Object> issueBody = issueBody(projectId, "Mejora de conciliación", "story");
        issueBody.put("assigneeId", ana.path("id").asText());
        issueBody.put("issueTypeId", customType.path("id").asText());
        JsonNode created = postJson("/api/issues", token, issueBody, 201);
        JsonNode issue = issue(created, created.path("issueKey").asText());
        assertThat(issue.path("issueTypeId").asText()).isEqualTo(customType.path("id").asText());

        JsonNode anaAfterAssignment = getJson("/api/bootstrap", anaToken);
        assertThat(anaAfterAssignment.path("notifications").size()).isGreaterThan(0);

        postJson("/api/issues/" + issue.path("id").asText() + "/watch", token, null, 200);
        postJson("/api/issues/" + issue.path("id").asText() + "/comments", token, Map.of(
                "body", "@" + ana.path("name").asText() + " revisa esta mejora"
        ), 200);
        JsonNode anaAfterMention = getJson("/api/bootstrap", login("ana@estudionorte.mx", "tum2026"));
        assertThat(anaAfterMention.path("notifications").toString()).contains("te mencionó");

        String email = "nueva." + System.nanoTime() + "@estudionorte.mx";
        JsonNode invitation = postJson("/api/projects/" + projectId + "/invitations", token, Map.of(
                "email", email,
                "role", "member"
        ), 201);
        String link = invitation.path("link").asText();
        String inviteToken = link.substring(link.indexOf("/invite/") + 8);

        JsonNode preview = read(mockMvc.perform(get("/api/invitations/" + inviteToken))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(preview.path("email").asText()).isEqualTo(email);

        JsonNode accepted = read(mockMvc.perform(post("/api/invitations/" + inviteToken + "/accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Nueva Persona",
                                "password", "nueva2026x"
                        ))))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(accepted.path("data").path("projects").toString()).contains("ATL");

        JsonNode forgot = read(mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk())
                .andReturn());
        String resetLink = forgot.path("devLink").asText();
        String resetToken = resetLink.substring(resetLink.indexOf("/reset/") + 7);
        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", resetToken,
                                "password", "cambiada2026"
                        ))))
                .andExpect(status().isNoContent());
        login(email, "cambiada2026");
    }

    @Test
    void refreshRotatesAndLogoutRevokesAllSessions() throws Exception {
        JsonNode login = read(mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "lucia@estudionorte.mx",
                                "password", "tum2026"
                        ))))
                .andExpect(status().isOk())
                .andReturn());
        String access = login.path("token").asText();
        String refresh = login.path("refreshToken").asText();
        assertThat(refresh).isNotBlank();

        JsonNode rotated = postJson("/api/auth/refresh", null, Map.of("refreshToken", refresh), 200);
        String newAccess = rotated.path("token").asText();
        String newRefresh = rotated.path("refreshToken").asText();
        assertThat(newAccess).isNotEqualTo(access);
        assertThat(newRefresh).isNotEqualTo(refresh);

        mockMvc.perform(get("/api/bootstrap").header("Authorization", bearer(newAccess)))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refresh))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/logout").header("Authorization", bearer(newAccess)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/bootstrap").header("Authorization", bearer(newAccess)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", newRefresh))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void attachmentsCanBeUploadedListedDownloadedAndDeleted() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);
        JsonNode project = project(data, "ATL");
        JsonNode created = postJson(
                "/api/issues",
                token,
                issueBody(project.path("id").asText(), "Adjuntos de prueba", "task"),
                201
        );
        String issueId = created.path("data").path("issues").findValues("id").get(0).asText();
        String issueKey = created.path("issueKey").asText();
        for (JsonNode issue : created.path("data").path("issues")) {
            if (issueKey.equals(issue.path("key").asText())) {
                issueId = issue.path("id").asText();
            }
        }

        MockMultipartFile file = new MockMultipartFile(
                "file", "nota.png", "image/png", new byte[] {1, 2, 3, 4}
        );
        JsonNode uploaded = read(mockMvc.perform(multipart("/api/issues/" + issueId + "/attachments")
                        .file(file)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isCreated())
                .andReturn());
        String attachmentId = uploaded.path("id").asText();
        assertThat(uploaded.path("name").asText()).isEqualTo("nota.png");
        assertThat(uploaded.path("commentId").isNull()).isTrue();

        JsonNode comment = postJson(
                "/api/issues/" + issueId + "/comments",
                token,
                Map.of("body", "Comentario con adjunto"),
                200
        );
        String commentId = comment.path("commentId").asText();
        MockMultipartFile commentFile = new MockMultipartFile(
                "file", "comentario.png", "image/png", new byte[] {5, 6, 7}
        );
        JsonNode commentAttachment = read(mockMvc.perform(multipart("/api/issues/" + issueId + "/attachments")
                        .file(commentFile)
                        .param("commentId", commentId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isCreated())
                .andReturn());
        assertThat(commentAttachment.path("commentId").asText()).isEqualTo(commentId);

        JsonNode list = getJson("/api/issues/" + issueId + "/attachments", token);
        assertThat(list.size()).isEqualTo(2);

        mockMvc.perform(get("/api/attachments/" + attachmentId).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(result -> assertThat(result.getResponse().getContentAsByteArray())
                        .containsExactly(1, 2, 3, 4));

        mockMvc.perform(delete("/api/attachments/" + attachmentId).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/attachments/" + attachmentId).header("Authorization", bearer(token)))
                .andExpect(status().isNotFound());
    }

    @Test
    void commentsCanBeEditedAndDeleted() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        JsonNode created = postJson(
                "/api/issues",
                token,
                issueBody(project.path("id").asText(), "Comentarios editables", "task"),
                201
        );
        String issueKey = created.path("issueKey").asText();
        JsonNode issue = issue(created, issueKey);
        String issueId = issue.path("id").asText();

        JsonNode comment = postJson(
                "/api/issues/" + issueId + "/comments",
                token,
                Map.of("body", "Texto original"),
                200
        );
        String commentId = comment.path("commentId").asText();

        JsonNode edited = putJson(
                "/api/issues/" + issueId + "/comments/" + commentId,
                token,
                Map.of("body", "Texto editado")
        );
        JsonNode editedIssue = issue(edited, issueKey);
        JsonNode editedComment = null;
        for (JsonNode item : editedIssue.path("comments")) {
            if (commentId.equals(item.path("id").asText())) editedComment = item;
        }
        assertThat(editedComment).isNotNull();
        assertThat(editedComment.path("body").asText()).isEqualTo("Texto editado");
        assertThat(editedComment.path("editedAt").isNull()).isFalse();

        JsonNode deleted = read(mockMvc.perform(delete("/api/issues/" + issueId + "/comments/" + commentId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(issue(deleted, issueKey).path("comments").size()).isZero();
    }

    @Test
    void notificationPreferencesCanBeReadAndUpdated() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode defaults = getJson("/api/notification-preferences", token);
        assertThat(defaults.path("emailEnabled").asBoolean()).isTrue();
        assertThat(defaults.path("emailAssigned").asBoolean()).isTrue();
        assertThat(defaults.path("emailMentioned").asBoolean()).isTrue();
        assertThat(defaults.path("emailComments").asBoolean()).isFalse();
        assertThat(defaults.path("emailStatus").asBoolean()).isFalse();

        JsonNode updated = putJson("/api/notification-preferences", token, Map.of(
                "emailEnabled", true,
                "emailAssigned", false,
                "emailMentioned", true,
                "emailComments", true,
                "emailStatus", true
        ));
        assertThat(updated.path("emailAssigned").asBoolean()).isFalse();
        assertThat(updated.path("emailComments").asBoolean()).isTrue();

        JsonNode reread = getJson("/api/notification-preferences", token);
        assertThat(reread.path("emailAssigned").asBoolean()).isFalse();
        assertThat(reread.path("emailStatus").asBoolean()).isTrue();

        putJson("/api/notification-preferences", token, Map.of(
                "emailEnabled", true,
                "emailAssigned", true,
                "emailMentioned", true,
                "emailComments", false,
                "emailStatus", false
        ));
    }

    @Test
    void pendingInvitationsCanBeListedAndRevoked() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        String email = "pendiente." + System.nanoTime() + "@estudionorte.mx";
        JsonNode created = postJson(
                "/api/projects/" + project.path("id").asText() + "/invitations",
                token,
                Map.of("email", email, "role", "member"),
                201
        );
        assertThat(created.path("link").asText()).contains("/#/invite/");

        JsonNode pending = getJson("/api/projects/" + project.path("id").asText() + "/invitations", token);
        String invitationId = null;
        for (JsonNode invitation : pending) {
            if (email.equals(invitation.path("email").asText())) invitationId = invitation.path("id").asText();
        }
        assertThat(invitationId).isNotNull();

        mockMvc.perform(delete("/api/invitations/" + invitationId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        JsonNode after = getJson("/api/projects/" + project.path("id").asText() + "/invitations", token);
        for (JsonNode invitation : after) {
            assertThat(invitation.path("email").asText()).isNotEqualTo(email);
        }
    }

    @Test
    void issuesCanBeRankedManually() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        String projectId = project.path("id").asText();
        JsonNode first = postJson(
                "/api/issues", token, issueBody(projectId, "Primera por rank", "task"), 201
        );
        JsonNode second = postJson(
                "/api/issues", token, issueBody(projectId, "Segunda por rank", "task"), 201
        );
        String firstKey = first.path("issueKey").asText();
        String secondKey = second.path("issueKey").asText();
        long firstRank = issue(first, firstKey).path("rank").asLong();
        long secondRank = issue(second, secondKey).path("rank").asLong();
        assertThat(secondRank).isGreaterThan(firstRank);

        JsonNode ranked = postJson(
                "/api/issues/" + issue(second, secondKey).path("id").asText() + "/rank",
                token,
                Map.of("beforeId", issue(first, firstKey).path("id").asText()),
                200
        );
        assertThat(issue(ranked, secondKey).path("rank").asLong())
                .isLessThan(issue(ranked, firstKey).path("rank").asLong());
    }

    @Test
    void recurringTaskCanBeConfigured() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        String projectId = project.path("id").asText();
        JsonNode created = postJson(
                "/api/issues", token, issueBody(projectId, "Tarea recurrente", "task"), 201
        );
        String key = created.path("issueKey").asText();
        JsonNode issue = issue(created, key);
        JsonNode updated = putJson(
                "/api/issues/" + issue.path("id").asText() + "/recurrence",
                token,
                Map.of("recurrence", "weekly")
        );
        assertThat(issue(updated, key).path("recurrence").asText()).isEqualTo("weekly");
    }

    @Test
    void issuesCanBeExportedAndImportedAsCsv() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        String projectId = project.path("id").asText();
        String exported = mockMvc.perform(get("/api/projects/" + projectId + "/issues.csv")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(exported).contains("key,title,description").contains("ATL-");

        String csv = "title,description,type,priority,points,labels\n"
                + "\"Tarea importada\",\"Descripción, con coma\",task,high,3,api|csv\n";
        MockMultipartFile file = new MockMultipartFile(
                "file", "tareas.csv", "text/csv", csv.getBytes(java.nio.charset.StandardCharsets.UTF_8)
        );
        JsonNode result = read(mockMvc.perform(multipart("/api/projects/" + projectId + "/issues/import")
                        .file(file)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(result.path("imported").asInt()).isEqualTo(1);
        JsonNode after = getJson("/api/bootstrap", token);
        boolean found = false;
        for (JsonNode issue : after.path("issues")) {
            if ("Tarea importada".equals(issue.path("title").asText())) found = true;
        }
        assertThat(found).isTrue();
    }

    @Test
    void savedFiltersCanBeSharedAndRemoved() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        String projectId = project.path("id").asText();
        JsonNode filter = postJson(
                "/api/projects/" + projectId + "/filters",
                token,
                Map.of("name", "Alta prioridad", "query", "priority:high status:active"),
                201
        );
        String filterId = filter.path("id").asText();
        assertThat(getJson("/api/projects/" + projectId + "/filters", token).size()).isGreaterThanOrEqualTo(1);
        mockMvc.perform(delete("/api/projects/" + projectId + "/filters/" + filterId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
    }

    @Test
    void customFieldsCanBeManagedAndFilled() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode project = project(getJson("/api/bootstrap", token), "ATL");
        JsonNode created = postJson(
                "/api/issues",
                token,
                issueBody(project.path("id").asText(), "Campos personalizados", "task"),
                201
        );
        String issueKey = created.path("issueKey").asText();
        JsonNode issue = issue(created, issueKey);

        JsonNode field = postJson(
                "/api/projects/" + project.path("id").asText() + "/custom-fields",
                token,
                Map.of("name", "Cliente", "type", "select", "options", java.util.List.of("A", "B")),
                201
        );
        String fieldId = field.path("id").asText();
        assertThat(field.path("options").size()).isEqualTo(2);
        assertThat(getJson("/api/projects/" + project.path("id").asText() + "/custom-fields", token).size())
                .isGreaterThanOrEqualTo(1);

        JsonNode values = putJson(
                "/api/issues/" + issue.path("id").asText() + "/custom-values",
                token,
                Map.of("values", Map.of(fieldId, "B"))
        );
        assertThat(values.path(fieldId).asText()).isEqualTo("B");
        assertThat(getJson("/api/issues/" + issue.path("id").asText() + "/custom-values", token)
                .path(fieldId).asText()).isEqualTo("B");

        mockMvc.perform(delete("/api/projects/" + project.path("id").asText() + "/custom-fields/" + fieldId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
    }

    @Test
    void notificationsInvitationsAndEmailAreCovered() throws Exception {
        String luciaToken = login("lucia@estudionorte.mx", "tum2026");
        String anaToken = login("ana@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", luciaToken);
        JsonNode project = project(data, "ATL");
        JsonNode ana = getJson("/api/bootstrap", anaToken).path("user");

        Map<String, Object> issueBody = issueBody(project.path("id").asText(), "Cobertura de avisos", "task");
        issueBody.put("assigneeId", ana.path("id").asText());
        JsonNode created = postJson("/api/issues", luciaToken, issueBody, 201);
        JsonNode issue = issue(created, created.path("issueKey").asText());

        JsonNode anaData = getJson("/api/bootstrap", anaToken);
        JsonNode notification = null;
        for (JsonNode item : anaData.path("notifications")) {
            if (issue.path("id").asText().equals(item.path("issueId").asText())) {
                notification = item;
                break;
            }
        }
        assertThat(notification).isNotNull();
        assertThat(notification.path("type").asText()).isEqualTo("assigned");

        JsonNode readData = postJson(
                "/api/notifications/" + notification.path("id").asText() + "/read",
                anaToken,
                null,
                200
        );
        JsonNode readNotification = null;
        for (JsonNode item : readData.path("notifications")) {
            if (notification.path("id").asText().equals(item.path("id").asText())) {
                readNotification = item;
            }
        }
        assertThat(readNotification).isNotNull();
        assertThat(readNotification.path("readAt").isNull()).isFalse();

        JsonNode allRead = postJson("/api/notifications/read-all", anaToken, null, 200);
        for (JsonNode item : allRead.path("notifications")) {
            assertThat(item.path("readAt").isNull()).isFalse();
        }

        JsonNode archived = postJson(
                "/api/notifications/" + notification.path("id").asText() + "/archive",
                anaToken,
                null,
                200
        );
        JsonNode archivedNotification = null;
        for (JsonNode item : archived.path("notifications")) {
            if (notification.path("id").asText().equals(item.path("id").asText())) {
                archivedNotification = item;
            }
        }
        assertThat(archivedNotification).isNotNull();
        assertThat(archivedNotification.path("archivedAt").isNull()).isFalse();

        JsonNode allArchived = postJson("/api/notifications/archive-all", anaToken, null, 200);
        for (JsonNode item : allArchived.path("notifications")) {
            assertThat(item.path("archivedAt").isNull()).isFalse();
        }

        JsonNode watched = postJson(
                "/api/issues/" + issue.path("id").asText() + "/watch",
                luciaToken,
                null,
                200
        );
        assertThat(issue(watched, issue.path("key").asText()).path("watching").asBoolean()).isTrue();
        JsonNode unwatched = read(mockMvc.perform(delete("/api/issues/" + issue.path("id").asText() + "/watch")
                        .header("Authorization", bearer(luciaToken)))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(issue(unwatched, issue.path("key").asText()).path("watching").asBoolean()).isFalse();

        String invitedEmail = "cobertura." + System.nanoTime() + "@estudionorte.mx";
        JsonNode invitation = postJson(
                "/api/projects/" + project.path("id").asText() + "/invitations",
                luciaToken,
                Map.of("email", invitedEmail, "role", "member"),
                201
        );
        String link = invitation.path("link").asText();
        String inviteToken = link.substring(link.indexOf("/invite/") + 8);

        JsonNode preview = read(mockMvc.perform(get("/api/invitations/" + inviteToken))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(preview.path("email").asText()).isEqualTo(invitedEmail);

        JsonNode accepted = read(mockMvc.perform(post("/api/invitations/" + inviteToken + "/accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Cobertura Invitación",
                                "password", "invitacion2026x"
                        ))))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(accepted.path("data").path("projects").toString()).contains("ATL");

        mockMvc.perform(get("/api/invitations/" + inviteToken))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/invitations/token-invalido"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/projects/" + project.path("id").asText() + "/invitations")
                        .header("Authorization", bearer(anaToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "sin.permiso." + System.nanoTime() + "@estudionorte.mx",
                                "role", "member"
                        ))))
                .andExpect(status().isForbidden());
    }

    @Test
    void overviewPreferencesAreValidatedAndScopedPerUser() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode defaults = getJson("/api/overview-preferences", token);
        assertThat(defaults.path("order").size()).isEqualTo(8);
        assertThat(defaults.path("order").get(0).asText()).isEqualTo("work-summary");
        assertThat(defaults.path("hidden").size()).isZero();

        java.util.List<String> customOrder = java.util.List.of(
                "chat", "my-work", "work-summary", "planning",
                "tickets", "crm", "team-load", "activity"
        );
        JsonNode saved = putJson("/api/overview-preferences", token, Map.of(
                "order", customOrder,
                "hidden", java.util.List.of("crm", "chat")
        ));
        assertThat(saved.path("order").size()).isEqualTo(8);
        assertThat(saved.path("order").get(0).asText()).isEqualTo("chat");
        assertThat(saved.path("hidden").toString()).contains("crm").contains("chat");

        JsonNode loaded = getJson("/api/overview-preferences", token);
        assertThat(loaded.path("order").get(1).asText()).isEqualTo("my-work");
        assertThat(loaded.path("hidden").size()).isEqualTo(2);

        String anaToken = login("ana@estudionorte.mx", "tum2026");
        JsonNode anaDefaults = getJson("/api/overview-preferences", anaToken);
        assertThat(anaDefaults.path("order").get(0).asText()).isEqualTo("work-summary");
        assertThat(anaDefaults.path("hidden").size()).isZero();

        mockMvc.perform(put("/api/overview-preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "order", java.util.List.of("chat", "chat"),
                                "hidden", java.util.List.of()
                        ))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/overview-preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "order", java.util.List.of("chat"),
                                "hidden", java.util.List.of("widget-inventado")
                        ))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/overview-preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "order", java.util.List.of(),
                                "hidden", java.util.List.of()
                        ))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/overview-preferences"))
                .andExpect(status().isUnauthorized());

        putJson("/api/overview-preferences", token, Map.of(
                "order", java.util.List.of(
                        "work-summary", "planning", "chat", "tickets",
                        "crm", "my-work", "team-load", "activity"
                ),
                "hidden", java.util.List.of()
        ));
    }

    @Test
    void ganttShareLinksArePublicReadOnlyAndRevocable() throws Exception {
        String token = login("lucia@estudionorte.mx", "tum2026");
        JsonNode data = getJson("/api/bootstrap", token);
        String projectId = project(data, "ATL").path("id").asText();

        JsonNode initial = getJson("/api/projects/" + projectId + "/gantt-share", token);
        assertThat(initial.path("active").asBoolean()).isFalse();

        JsonNode created = postJson("/api/projects/" + projectId + "/gantt-share", token, null, 200);
        String shareToken = created.path("token").asText();
        assertThat(shareToken).hasSizeGreaterThan(20);
        assertThat(created.path("expiresAt").asText()).isNotBlank();
        assertThat(getJson("/api/projects/" + projectId + "/gantt-share", token).path("active").asBoolean()).isTrue();

        JsonNode snapshot = read(mockMvc.perform(get("/api/share/gantt/" + shareToken))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(snapshot.path("projectKey").asText()).isEqualTo("ATL");
        assertThat(snapshot.path("groups").isArray()).isTrue();
        assertThat(snapshot.path("undatedCount").asInt()).isGreaterThanOrEqualTo(0);
        assertThat(snapshot.toString()).doesNotContain("@");

        mockMvc.perform(get("/api/share/gantt/no-existe"))
                .andExpect(status().isNotFound());

        JsonNode replaced = postJson("/api/projects/" + projectId + "/gantt-share", token, null, 200);
        String secondToken = replaced.path("token").asText();
        mockMvc.perform(get("/api/share/gantt/" + shareToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/share/gantt/" + secondToken))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/projects/" + projectId + "/gantt-share")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/share/gantt/" + secondToken))
                .andExpect(status().isNotFound());
        assertThat(getJson("/api/projects/" + projectId + "/gantt-share", token).path("active").asBoolean()).isFalse();
    }

    private JsonNode column(JsonNode project, String name) {
        for (JsonNode status : project.path("statuses")) {
            if (name.equals(status.path("name").asText())) return status;
        }
        throw new AssertionError("No existe la columna " + name);
    }

    private JsonNode postJson(String path, String token, Object body, int expectedStatus) throws Exception {
        var request = post(path).header("Authorization", bearer(token));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        return read(mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn());
    }

    private JsonNode patchJson(String path, String token, Object body) throws Exception {
        return read(mockMvc.perform(patch(path)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn());
    }

    private JsonNode putJson(String path, String token, Object body) throws Exception {
        return read(mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(path)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn());
    }

    private JsonNode issue(JsonNode response, String key) {
        JsonNode issues = response.has("data") ? response.path("data").path("issues") : response.path("issues");
        for (JsonNode issue : issues) {
            if (key.equals(issue.path("key").asText())) return issue;
        }
        throw new AssertionError("No existe la incidencia " + key);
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

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode project(JsonNode data, String key) {
        for (JsonNode project : data.path("projects")) {
            if (key.equals(project.path("key").asText())) return project;
        }
        throw new AssertionError("No existe el proyecto " + key);
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}

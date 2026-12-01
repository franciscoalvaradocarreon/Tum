package com.tum.customfield;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class CustomFieldService {

    private final ProjectCustomFieldRepository fieldRepository;
    private final IssueCustomValueRepository valueRepository;
    private final ProjectRepository projectRepository;
    private final IssueRepository issueRepository;
    private final ProjectAccessService projectAccess;

    public CustomFieldService(
            ProjectCustomFieldRepository fieldRepository,
            IssueCustomValueRepository valueRepository,
            ProjectRepository projectRepository,
            IssueRepository issueRepository,
            ProjectAccessService projectAccess
    ) {
        this.fieldRepository = fieldRepository;
        this.valueRepository = valueRepository;
        this.projectRepository = projectRepository;
        this.issueRepository = issueRepository;
        this.projectAccess = projectAccess;
    }

    @Transactional(readOnly = true)
    public List<CustomFieldDtos.CustomFieldDto> fields(AuthPrincipal principal, UUID projectId) {
        project(principal, projectId);
        return fieldRepository.findAllByProjectIdOrderByPositionAsc(projectId).stream()
                .map(this::dto)
                .toList();
    }

    @Transactional
    public CustomFieldDtos.CustomFieldDto create(
            AuthPrincipal principal,
            UUID projectId,
            CustomFieldDtos.FieldRequest request
    ) {
        Project project = project(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());
        ProjectCustomField field = new ProjectCustomField();
        field.setProject(project);
        apply(field, request);
        field.setPosition((int) fieldRepository.countByProjectId(projectId) + 1);
        field.setCreatedAt(Instant.now());
        return dto(fieldRepository.save(field));
    }

    @Transactional
    public CustomFieldDtos.CustomFieldDto update(
            AuthPrincipal principal,
            UUID projectId,
            UUID fieldId,
            CustomFieldDtos.FieldRequest request
    ) {
        project(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());
        ProjectCustomField field = fieldRepository.findByIdAndProjectId(fieldId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El campo no existe."));
        apply(field, request);
        return dto(field);
    }

    @Transactional
    public void delete(AuthPrincipal principal, UUID projectId, UUID fieldId) {
        project(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());
        ProjectCustomField field = fieldRepository.findByIdAndProjectId(fieldId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El campo no existe."));
        valueRepository.deleteAllByFieldId(fieldId);
        fieldRepository.delete(field);
    }

    @Transactional(readOnly = true)
    public Map<UUID, String> values(AuthPrincipal principal, UUID issueId) {
        Issue issue = issue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        Map<UUID, String> values = new LinkedHashMap<>();
        valueRepository.findAllByIssueId(issueId)
                .forEach(value -> values.put(value.getField().getId(), value.getValue()));
        return values;
    }

    @Transactional
    public Map<UUID, String> updateValues(
            AuthPrincipal principal,
            UUID issueId,
            Map<UUID, String> requested
    ) {
        Issue issue = issue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        Map<UUID, String> values = requested == null ? Map.of() : requested;
        for (ProjectCustomField field : fieldRepository.findAllByProjectIdOrderByPositionAsc(issue.getProject().getId())) {
            String value = values.get(field.getId());
            IssueCustomValue stored = valueRepository.findByIssueIdAndFieldId(issueId, field.getId()).orElse(null);
            if (value == null || value.isBlank()) {
                if (stored != null) valueRepository.delete(stored);
                continue;
            }
            if (value.length() > 1000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "El valor del campo es demasiado largo.");
            }
            if (stored == null) {
                stored = new IssueCustomValue();
                stored.setIssue(issue);
                stored.setField(field);
            }
            stored.setValue(value.trim());
            stored.setUpdatedAt(Instant.now());
            valueRepository.save(stored);
        }
        return values(principal, issueId);
    }

    private void apply(ProjectCustomField field, CustomFieldDtos.FieldRequest request) {
        String type = request.type().toLowerCase(Locale.ROOT);
        if (!List.of("text", "number", "select").contains(type)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El tipo de campo no es válido.");
        }
        field.setName(request.name().trim());
        field.setFieldType(type);
        field.setOptions(type.equals("select") && request.options() != null
                ? String.join(",", request.options().stream().map(String::trim).filter(value -> !value.isBlank()).toList())
                : null);
    }

    private Project project(AuthPrincipal principal, UUID projectId) {
        Project project = projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireEditor(projectId, principal.userId());
        return project;
    }

    private Issue issue(AuthPrincipal principal, UUID issueId) {
        return issueRepository.findInWorkspace(issueId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La tarea no existe."));
    }

    private CustomFieldDtos.CustomFieldDto dto(ProjectCustomField field) {
        List<String> options = field.getOptions() == null
                ? List.of()
                : Arrays.stream(field.getOptions().split(",")).filter(value -> !value.isBlank()).toList();
        return new CustomFieldDtos.CustomFieldDto(
                field.getId(),
                field.getName(),
                field.getFieldType(),
                options,
                field.getPosition()
        );
    }
}

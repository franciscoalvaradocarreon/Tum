package com.tum.csv;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.issue.Issue;
import com.tum.issue.IssueDtos;
import com.tum.issue.IssueRepository;
import com.tum.issue.IssueService;
import com.tum.issue.Priority;
import com.tum.issue.IssueType;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class CsvService {

    private final ProjectRepository projectRepository;
    private final IssueRepository issueRepository;
    private final IssueService issueService;
    private final ProjectAccessService projectAccess;

    public CsvService(
            ProjectRepository projectRepository,
            IssueRepository issueRepository,
            IssueService issueService,
            ProjectAccessService projectAccess
    ) {
        this.projectRepository = projectRepository;
        this.issueRepository = issueRepository;
        this.issueService = issueService;
        this.projectAccess = projectAccess;
    }

    @Transactional(readOnly = true)
    public String export(AuthPrincipal principal, UUID projectId) {
        project(principal, projectId);
        StringBuilder csv = new StringBuilder("key,title,description,type,status,priority,points,labels,sprint\n");
        for (Issue issue : issueRepository.findAllInWorkspace(principal.workspaceId())) {
            if (!issue.getProject().getId().equals(projectId)) continue;
            csv.append(escape(issue.getKey())).append(',')
                    .append(escape(issue.getTitle())).append(',')
                    .append(escape(issue.getDescription())).append(',')
                    .append(issue.getType().name()).append(',')
                    .append(issue.getStatus().name()).append(',')
                    .append(issue.getPriority().name()).append(',')
                    .append(issue.getPoints()).append(',')
                    .append(escape(issue.getLabels().stream().map(com.tum.issue.Label::getName).collect(java.util.stream.Collectors.joining("|")))).append(',')
                    .append(escape(issue.getSprint() == null ? "" : issue.getSprint().getName()))
                    .append('\n');
        }
        return csv.toString();
    }

    @Transactional
    public ImportResult importCsv(AuthPrincipal principal, UUID projectId, MultipartFile file) {
        project(principal, projectId);
        projectAccess.requireEditor(projectId, principal.userId());
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selecciona un archivo CSV.");
        }
        int imported = 0;
        List<String> errors = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String headerLine = reader.readLine();
            if (headerLine == null) return new ImportResult(0, List.of("El archivo está vacío."));
            String[] header = parseLine(headerLine);
            String line;
            int row = 1;
            while ((line = reader.readLine()) != null) {
                row++;
                if (line.isBlank()) continue;
                String[] values = parseLine(line);
                try {
                    String title = value(header, values, "title");
                    if (title.isBlank()) throw new IllegalArgumentException("Falta el título.");
                    String typeValue = value(header, values, "type");
                    String priorityValue = value(header, values, "priority");
                    IssueType type = typeValue.isBlank() ? IssueType.task : IssueType.valueOf(typeValue.toLowerCase(Locale.ROOT));
                    Priority priority = priorityValue.isBlank() ? Priority.medium : Priority.valueOf(priorityValue.toLowerCase(Locale.ROOT));
                    int points = value(header, values, "points").isBlank() ? 1 : (int) Double.parseDouble(value(header, values, "points"));
                    List<String> labels = value(header, values, "labels").isBlank()
                            ? List.of()
                            : List.of(value(header, values, "labels").split("\\|"));
                    issueService.create(principal, new IssueDtos.CreateIssueRequest(
                            projectId, title, value(header, values, "description"), type, priority,
                            null, points, null, null, null, null, null, null, null, labels, null, null, null
                    ));
                    imported++;
                } catch (RuntimeException error) {
                    errors.add("Fila " + row + ": " + error.getMessage());
                }
            }
        } catch (IOException error) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No se pudo leer el CSV.");
        }
        return new ImportResult(imported, errors);
    }

    private Project project(AuthPrincipal principal, UUID projectId) {
        Project project = projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireEditor(projectId, principal.userId());
        return project;
    }

    private String value(String[] header, String[] values, String name) {
        for (int index = 0; index < header.length; index++) {
            if (header[index].trim().equalsIgnoreCase(name)) {
                return index < values.length ? values[index].trim() : "";
            }
        }
        return "";
    }

    private String escape(String value) {
        String safe = value == null ? "" : value;
        // Evita inyección de fórmulas al abrir el CSV en una hoja de cálculo.
        if (!safe.isEmpty() && "=+-@".indexOf(safe.charAt(0)) >= 0) {
            safe = "'" + safe;
        }
        return '"' + safe.replace("\"", "\"\"") + '"';
    }

    private String[] parseLine(String line) {
        List<String> values = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        boolean quoted = false;
        for (int index = 0; index < line.length(); index++) {
            char character = line.charAt(index);
            if (character == '"') {
                if (quoted && index + 1 < line.length() && line.charAt(index + 1) == '"') {
                    current.append('"');
                    index++;
                } else {
                    quoted = !quoted;
                }
            } else if (character == ',' && !quoted) {
                values.add(current.toString());
                current.setLength(0);
            } else {
                current.append(character);
            }
        }
        values.add(current.toString());
        return values.toArray(String[]::new);
    }

    public record ImportResult(int imported, List<String> errors) {
    }
}

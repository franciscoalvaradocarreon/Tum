package com.tum.project;

import com.tum.issue.Status;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class ProjectDtos {

    private ProjectDtos() {
    }

    public record CreateProjectRequest(
            @NotBlank(message = "Escribe una clave.")
            @Pattern(regexp = "[A-Za-z][A-Za-z0-9]{1,7}", message = "La clave debe tener entre 2 y 8 letras o números.")
            String key,

            @NotBlank(message = "Escribe un nombre.")
            @Size(max = 120, message = "El nombre es demasiado largo.")
            String name,

            @Size(max = 500, message = "La descripción es demasiado larga.")
            String description,

            UUID leadId,

            BoardType boardType,

            Boolean privateProject
    ) {
    }

    public record UpdateProjectRequest(
            @NotBlank(message = "Escribe un nombre.")
            @Size(max = 120, message = "El nombre es demasiado largo.")
            String name,

            @Size(max = 500, message = "La descripción es demasiado larga.")
            String description,

            UUID leadId,

            BoardType boardType,

            Boolean privateProject
    ) {
    }

    public record StatusRequest(
            @NotBlank(message = "Escribe un nombre.")
            @Size(max = 40, message = "El nombre es demasiado largo.")
            String name,

            @NotNull(message = "Elige un estado.")
            Status legacyStatus,

            Integer wipLimit
    ) {
    }

    public record StatusOrderRequest(
            @NotEmpty(message = "El orden no puede estar vacío.")
            List<UUID> ids
    ) {
    }

    public record VersionRequest(
            @NotBlank(message = "Escribe un nombre.")
            @Size(max = 80, message = "El nombre es demasiado largo.")
            String name,

            @Size(max = 500, message = "La descripción es demasiado larga.")
            String description,

            LocalDate startDate,
            LocalDate releaseDate,
            Boolean released
    ) {
    }

    public record ComponentRequest(
            @NotBlank(message = "Escribe un nombre.")
            @Size(max = 80, message = "El nombre es demasiado largo.")
            String name,

            @Size(max = 300, message = "La descripción es demasiado larga.")
            String description
    ) {
    }

    public record TransitionPair(UUID fromStatusId, UUID toStatusId) {
    }

    public record TransitionRequest(List<TransitionPair> transitions) {
    }

    public record IssueTypeRequest(
            @NotBlank(message = "Escribe un nombre.")
            @Size(max = 40, message = "El nombre es demasiado largo.")
            String name,

            @NotNull(message = "Elige un tipo base.")
            com.tum.issue.IssueType baseType
    ) {
    }
}

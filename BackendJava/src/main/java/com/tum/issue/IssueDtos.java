package com.tum.issue;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class IssueDtos {

    private IssueDtos() {
    }

    public record CreateIssueRequest(
            @NotNull(message = "Elige un proyecto.")
            UUID projectId,

            @NotBlank(message = "Escribe un título.")
            @Size(max = 300, message = "El título es demasiado largo.")
            String title,

            @Size(max = 10000, message = "La descripción es demasiado larga.")
            String description,

            @NotNull(message = "Elige un tipo.")
            IssueType type,

            @NotNull(message = "Elige una prioridad.")
            Priority priority,

            UUID assigneeId,

            @Min(value = 0, message = "Los puntos no pueden ser negativos.")
            @Max(value = 100, message = "Los puntos son demasiado altos.")
            Integer points,

            UUID sprintId,

            UUID epicId,

            UUID parentId,

            UUID columnId,

            UUID versionId,

            UUID componentId,

            UUID issueTypeId,

            @Size(max = 8, message = "Una tarea no puede tener más de 8 etiquetas.")
            List<@Size(max = 50, message = "Una etiqueta es demasiado larga.") String> labels,

            Status status,

            LocalDate startDate,

            LocalDate dueDate
    ) {
    }

    public record UpdateIssueRequest(
            @NotBlank(message = "Escribe un título.")
            @Size(max = 300, message = "El título es demasiado largo.")
            String title,

            @Size(max = 10000, message = "La descripción es demasiado larga.")
            String description,

            @NotNull(message = "Elige un tipo.")
            IssueType type,

            @NotNull(message = "Elige una prioridad.")
            Priority priority,

            UUID assigneeId,

            @Min(value = 0, message = "Los puntos no pueden ser negativos.")
            @Max(value = 100, message = "Los puntos son demasiado altos.")
            Integer points,

            UUID sprintId,

            UUID epicId,

            UUID parentId,

            UUID columnId,

            UUID versionId,

            UUID componentId,

            UUID issueTypeId,

            @Size(max = 8, message = "Una tarea no puede tener más de 8 etiquetas.")
            List<@Size(max = 50, message = "Una etiqueta es demasiado larga.") String> labels,

            @NotNull(message = "Elige un estado.")
            Status status,

            LocalDate startDate,

            LocalDate dueDate
    ) {
    }

    public record MoveIssueRequest(UUID sprintId, Status status, UUID columnId) {
    }

    public record CommentRequest(
            @NotBlank(message = "Escribe un comentario.")
            @Size(max = 4000, message = "El comentario es demasiado largo.")
            String body
    ) {
    }

    public record RankRequest(UUID beforeId) {
    }
}

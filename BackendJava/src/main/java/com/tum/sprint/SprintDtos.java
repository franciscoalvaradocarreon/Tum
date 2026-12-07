package com.tum.sprint;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public final class SprintDtos {

    private SprintDtos() {
    }

    public record CreateSprintRequest(
            @NotNull(message = "Elige un proyecto.")
            UUID projectId,
            Boolean activate
    ) {
    }

    public record UpdateSprintRequest(
            @Size(max = 300, message = "La descripción es demasiado larga.")
            String theme
    ) {
    }
}

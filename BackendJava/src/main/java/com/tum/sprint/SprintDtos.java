package com.tum.sprint;

import jakarta.validation.constraints.NotNull;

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
}

package com.tum.absence;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.UUID;

public final class AbsenceDtos {
    private AbsenceDtos() {}

    public record CreateAbsenceRequest(
            UUID userId,
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate,
            @NotBlank String kind,
            String note
    ) {}

    public record AbsenceDto(
            UUID id,
            UUID userId,
            String userName,
            LocalDate startDate,
            LocalDate endDate,
            String kind,
            String note
    ) {}
}

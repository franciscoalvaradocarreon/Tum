package com.tum.customfield;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class CustomFieldDtos {

    private CustomFieldDtos() {
    }

    public record CustomFieldDto(
            UUID id,
            String name,
            String type,
            List<String> options,
            int position
    ) {
    }

    public record FieldRequest(
            @NotBlank(message = "Escribe un nombre.")
            @Size(max = 80, message = "El nombre es demasiado largo.")
            String name,
            @NotBlank(message = "Elige un tipo.")
            String type,
            List<String> options
    ) {
    }

    public record ValuesRequest(Map<UUID, String> values) {
    }
}

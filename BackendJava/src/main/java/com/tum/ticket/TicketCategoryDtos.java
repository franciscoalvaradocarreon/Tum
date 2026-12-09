package com.tum.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public final class TicketCategoryDtos {
    private TicketCategoryDtos() {}
    public record CategoryDto(UUID id, UUID parentId, String parentName, String name, Integer slaMinutes) {}
    public record CategoryRequest(
            @NotBlank @Size(max=80) String name,
            UUID parentId,
            Integer slaMinutes
    ) {}
    public record CategoryList(List<CategoryDto> categories) {}
}

package com.tum.ticket;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class TicketCategoryService {
    private final TicketCategoryRepository categories;
    private final WorkspaceRepository workspaces;
    public TicketCategoryService(TicketCategoryRepository categories, WorkspaceRepository workspaces) {
        this.categories = categories; this.workspaces = workspaces;
    }

    @Transactional(readOnly = true)
    public List<TicketCategoryDtos.CategoryDto> list(AuthPrincipal principal) {
        return categories.findAllByWorkspaceIdAndActiveTrueOrderByNameAsc(principal.workspaceId())
                .stream().map(this::dto).toList();
    }

    @Transactional
    public TicketCategoryDtos.CategoryDto create(AuthPrincipal principal, TicketCategoryDtos.CategoryRequest request) {
        TicketCategory category = new TicketCategory();
        category.setWorkspace(workspaces.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El espacio no existe.")));
        category.setName(request.name().trim());
        if (request.parentId() != null) category.setParent(categories.findByIdAndWorkspaceId(request.parentId(), principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La categoría padre no existe.")));
        category.setSlaMinutes(request.slaMinutes());
        category.setActive(true); category.setCreatedAt(Instant.now());
        return dto(categories.save(category));
    }

    @Transactional
    public void delete(AuthPrincipal principal, UUID id) {
        TicketCategory category = categories.findByIdAndWorkspaceId(id, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La categoría no existe."));
        category.setActive(false);
    }

    private TicketCategoryDtos.CategoryDto dto(TicketCategory c) {
        return new TicketCategoryDtos.CategoryDto(c.getId(), c.getParent() == null ? null : c.getParent().getId(),
                c.getParent() == null ? null : c.getParent().getName(), c.getName(), c.getSlaMinutes());
    }
}

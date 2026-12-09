package com.tum.ticket;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TicketCategoryRepository extends JpaRepository<TicketCategory, UUID> {
    List<TicketCategory> findAllByWorkspaceIdAndActiveTrueOrderByNameAsc(UUID workspaceId);
    Optional<TicketCategory> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}

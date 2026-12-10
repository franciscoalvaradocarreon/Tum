package com.tum.ticket;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TicketCannedResponseRepository extends JpaRepository<TicketCannedResponse, UUID> {
    List<TicketCannedResponse> findAllByWorkspaceIdOrderByTitleAsc(UUID workspaceId);
    Optional<TicketCannedResponse> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}

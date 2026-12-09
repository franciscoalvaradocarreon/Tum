package com.tum.ticket;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TicketRepository extends JpaRepository<Ticket, UUID> {
    List<Ticket> findAllByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    List<Ticket> findAllByIssueIdOrderByCreatedAtDesc(UUID issueId);
    Optional<Ticket> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
    @Query("select coalesce(max(t.number), 0) from Ticket t where t.workspace.id = :workspaceId")
    int maxNumber(@Param("workspaceId") UUID workspaceId);
    List<Ticket> findAllByResolvedAtIsNullAndDueAtBeforeAndSlaNotifiedAtIsNull(Instant cutoff);
    List<Ticket> findAllByResolvedAtIsNullAndSlaPausedAtIsNull();
}

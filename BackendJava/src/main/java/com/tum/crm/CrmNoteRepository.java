package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CrmNoteRepository extends JpaRepository<CrmNote, UUID> {
    List<CrmNote> findAllByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);

    Optional<CrmNote> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    List<CrmNote> findAllByWorkspaceIdAndTargetTypeAndTargetId(
            UUID workspaceId,
            CrmTargetType targetType,
            UUID targetId
    );
}

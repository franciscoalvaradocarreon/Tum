package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CrmActivityRepository extends JpaRepository<CrmActivity, UUID> {
    List<CrmActivity> findAllByWorkspaceIdOrderByOccurredAtDesc(UUID workspaceId);

    Optional<CrmActivity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    List<CrmActivity> findAllByWorkspaceIdAndTargetTypeAndTargetId(
            UUID workspaceId,
            CrmTargetType targetType,
            UUID targetId
    );
}

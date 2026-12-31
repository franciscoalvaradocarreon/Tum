package com.tum.share;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GanttShareLinkRepository extends JpaRepository<GanttShareLink, UUID> {

    List<GanttShareLink> findAllByProjectIdAndWorkspaceIdOrderByCreatedAtDesc(UUID projectId, UUID workspaceId);

    Optional<GanttShareLink> findByTokenHash(String tokenHash);
}

package com.tum.project;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectStatusRepository extends JpaRepository<ProjectStatus, UUID> {

    List<ProjectStatus> findAllByProjectIdOrderByPositionAsc(UUID projectId);

    Optional<ProjectStatus> findByIdAndProjectId(UUID id, UUID projectId);

    Optional<ProjectStatus> findFirstByProjectIdAndLegacyStatusOrderByPositionAsc(
            UUID projectId,
            com.tum.issue.Status legacyStatus
    );

    Optional<ProjectStatus> findFirstByProjectIdOrderByPositionAsc(UUID projectId);

    boolean existsByProjectIdAndNameIgnoreCase(UUID projectId, String name);
}

package com.tum.project;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectIssueTypeRepository extends JpaRepository<ProjectIssueType, UUID> {

    List<ProjectIssueType> findAllByProjectIdOrderByPositionAsc(UUID projectId);

    Optional<ProjectIssueType> findByIdAndProjectId(UUID id, UUID projectId);

    boolean existsByProjectIdAndNameIgnoreCase(UUID projectId, String name);
}

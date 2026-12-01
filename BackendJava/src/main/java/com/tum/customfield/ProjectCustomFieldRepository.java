package com.tum.customfield;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectCustomFieldRepository extends JpaRepository<ProjectCustomField, UUID> {

    List<ProjectCustomField> findAllByProjectIdOrderByPositionAsc(UUID projectId);

    Optional<ProjectCustomField> findByIdAndProjectId(UUID id, UUID projectId);

    long countByProjectId(UUID projectId);
}

package com.tum.project;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProjectStatusTransitionRepository extends JpaRepository<ProjectStatusTransition, UUID> {

    List<ProjectStatusTransition> findAllByProjectId(UUID projectId);

    boolean existsByProjectId(UUID projectId);

    boolean existsByProjectIdAndFromStatusIdAndToStatusId(
            UUID projectId,
            UUID fromStatusId,
            UUID toStatusId
    );

    void deleteAllByProjectId(UUID projectId);
}

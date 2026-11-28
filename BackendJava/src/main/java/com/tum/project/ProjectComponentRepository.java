package com.tum.project;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectComponentRepository extends JpaRepository<ProjectComponent, UUID> {

    List<ProjectComponent> findAllByProjectIdOrderByNameAsc(UUID projectId);

    Optional<ProjectComponent> findByIdAndProjectId(UUID id, UUID projectId);

    boolean existsByProjectIdAndNameIgnoreCase(UUID projectId, String name);
}

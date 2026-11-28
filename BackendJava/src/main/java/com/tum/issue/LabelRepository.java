package com.tum.issue;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface LabelRepository extends JpaRepository<Label, UUID> {
    Optional<Label> findByWorkspaceIdAndNameIgnoreCase(UUID workspaceId, String name);
}

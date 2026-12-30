package com.tum.overview;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OverviewPreferenceRepository extends JpaRepository<OverviewPreference, UUID> {

    Optional<OverviewPreference> findByUserIdAndWorkspaceId(UUID userId, UUID workspaceId);
}

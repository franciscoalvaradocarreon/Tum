package com.tum.absence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AbsenceRepository extends JpaRepository<Absence, UUID> {
    List<Absence> findAllByWorkspaceIdOrderByStartDateAsc(UUID workspaceId);
}

package com.tum.sprint;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SprintRepository extends JpaRepository<Sprint, UUID> {

    List<Sprint> findByProjectIdOrderByStartDateAsc(UUID projectId);

    Optional<Sprint> findFirstByProjectIdAndStateOrderByStartDateAsc(UUID projectId, SprintState state);

    @Query("select s from Sprint s where s.project.workspace.id = :workspaceId order by s.startDate asc")
    List<Sprint> findAllInWorkspace(@Param("workspaceId") UUID workspaceId);

    @Query("select s from Sprint s where s.id = :id and s.project.workspace.id = :workspaceId")
    Optional<Sprint> findInWorkspace(@Param("id") UUID id, @Param("workspaceId") UUID workspaceId);

    boolean existsByProjectIdAndState(UUID projectId, SprintState state);
}

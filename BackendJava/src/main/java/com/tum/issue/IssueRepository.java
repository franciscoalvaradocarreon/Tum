package com.tum.issue;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IssueRepository extends JpaRepository<Issue, UUID> {

    @Query("select i from Issue i where i.project.workspace.id = :workspaceId order by i.createdAt asc")
    List<Issue> findAllInWorkspace(@Param("workspaceId") UUID workspaceId);

    @Query("select i from Issue i where i.id = :id and i.project.workspace.id = :workspaceId")
    Optional<Issue> findInWorkspace(@Param("id") UUID id, @Param("workspaceId") UUID workspaceId);

    List<Issue> findAllBySprintId(UUID sprintId);

    List<Issue> findAllByParentId(UUID parentId);

    List<Issue> findAllByEpicId(UUID epicId);

    List<Issue> findAllByProjectIdAndType(UUID projectId, IssueType type);

    long countByProjectIdAndColumnId(UUID projectId, UUID columnId);

    long countBySprintIdAndColumnId(UUID sprintId, UUID columnId);

    long countBySprintIdAndStatusNot(UUID sprintId, Status status);

    @Query("select coalesce(max(i.rankPosition), 0) from Issue i where i.project.id = :projectId")
    long maxRank(@Param("projectId") UUID projectId);
    List<Issue> findAllByRecurrenceNotAndRecurrenceNextAtLessThanEqual(Recurrence recurrence, java.time.Instant nextAt);

}

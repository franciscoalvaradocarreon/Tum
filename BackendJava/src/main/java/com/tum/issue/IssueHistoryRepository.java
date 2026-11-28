package com.tum.issue;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface IssueHistoryRepository extends JpaRepository<IssueHistory, UUID> {

    @Query("""
            select h from IssueHistory h
            where h.issue.project.workspace.id = :workspaceId
            order by h.createdAt desc
            """)
    List<IssueHistory> findAllInWorkspace(@Param("workspaceId") UUID workspaceId);

    List<IssueHistory> findAllByIssueIdOrderByCreatedAtDesc(UUID issueId);
}

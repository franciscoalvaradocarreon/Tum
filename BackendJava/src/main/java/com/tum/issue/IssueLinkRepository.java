package com.tum.issue;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IssueLinkRepository extends JpaRepository<IssueLink, UUID> {

    @Query("""
            select l from IssueLink l
            where l.source.project.workspace.id = :workspaceId
            order by l.createdAt asc
            """)
    List<IssueLink> findAllInWorkspace(@Param("workspaceId") UUID workspaceId);

    boolean existsBySourceIdAndTargetIdAndType(UUID sourceId, UUID targetId, IssueLinkType type);
}

package com.tum.issue;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface IssueWatcherRepository extends JpaRepository<IssueWatcher, IssueWatcherId> {

    List<IssueWatcher> findAllByIdIssueId(UUID issueId);

    boolean existsByIdIssueIdAndIdUserId(UUID issueId, UUID userId);

    void deleteByIdIssueIdAndIdUserId(UUID issueId, UUID userId);
}

package com.tum.issue;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface IssueMovementRepository extends JpaRepository<IssueMovement, UUID> {
    List<IssueMovement> findAllByIssueIdOrderByCreatedAtDesc(UUID issueId);
}

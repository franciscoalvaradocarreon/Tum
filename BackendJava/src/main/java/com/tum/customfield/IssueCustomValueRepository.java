package com.tum.customfield;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IssueCustomValueRepository extends JpaRepository<IssueCustomValue, UUID> {

    List<IssueCustomValue> findAllByIssueId(UUID issueId);

    Optional<IssueCustomValue> findByIssueIdAndFieldId(UUID issueId, UUID fieldId);

    void deleteAllByFieldId(UUID fieldId);
}

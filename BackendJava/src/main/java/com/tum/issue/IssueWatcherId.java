package com.tum.issue;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.util.UUID;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@EqualsAndHashCode
public class IssueWatcherId implements Serializable {

    @Column(name = "issue_id")
    private UUID issueId;

    @Column(name = "user_id")
    private UUID userId;

    public IssueWatcherId(UUID issueId, UUID userId) {
        this.issueId = issueId;
        this.userId = userId;
    }
}

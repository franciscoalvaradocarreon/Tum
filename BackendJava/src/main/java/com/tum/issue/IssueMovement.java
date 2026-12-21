package com.tum.issue;

import com.tum.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "issue_movements")
@Getter
@Setter
@NoArgsConstructor
public class IssueMovement {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(name = "issue_id", nullable = false)
    private UUID issueId;
    @Column(name = "actor_id")
    private UUID actorId;
    @Column(name = "from_sprint_id")
    private UUID fromSprintId;
    @Column(name = "to_sprint_id")
    private UUID toSprintId;
    @Column(name = "from_column_id")
    private UUID fromColumnId;
    @Column(name = "to_column_id")
    private UUID toColumnId;
    @Column(name = "from_status", nullable = false, length = 20)
    private String fromStatus;
    @Column(name = "to_status", nullable = false, length = 20)
    private String toStatus;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(nullable = false)
    private boolean undone;
    @Column(nullable = false)
    private boolean superseded;
}

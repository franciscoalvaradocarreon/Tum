package com.tum.ticket;

import com.tum.workspace.Workspace;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ticket_canned_responses")
@Getter @Setter @NoArgsConstructor
public class TicketCannedResponse {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workspace_id", nullable = false)
    private Workspace workspace;
    @Column(nullable = false, length = 120)
    private String title;
    @Column(nullable = false, columnDefinition = "text")
    private String body;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}

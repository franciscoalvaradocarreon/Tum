package com.tum.issue;

import com.tum.auth.AuthPrincipal;
import com.tum.events.WorkspaceEventsService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.Dtos.CreateCommentResponse;
import com.tum.snapshot.Dtos.CreateIssueResponse;
import com.tum.snapshot.SnapshotService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/issues")
public class IssueController {

    private final IssueService issueService;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public IssueController(
            IssueService issueService,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.issueService = issueService;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @PostMapping
    public ResponseEntity<CreateIssueResponse> create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody IssueDtos.CreateIssueRequest request
    ) {
        String issueKey = issueService.create(principal, request);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new CreateIssueResponse(issueKey, data));
    }

    @PutMapping("/{id}")
    public BootstrapDto update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody IssueDtos.UpdateIssueRequest request
    ) {
        issueService.update(principal, id, request);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PutMapping("/{id}/recurrence")
    public BootstrapDto recurrence(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @RequestBody java.util.Map<String, String> body
    ) {
        issueService.updateRecurrence(principal, id, body.getOrDefault("recurrence", "none"));
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PostMapping("/{id}/move")
    public BootstrapDto move(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @RequestBody IssueDtos.MoveIssueRequest request
    ) {
        issueService.move(principal, id, request);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PostMapping("/{id}/undo-move")
    public BootstrapDto undoMove(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        issueService.undoMove(principal, id);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PostMapping("/{id}/redo-move")
    public BootstrapDto redoMove(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        issueService.redoMove(principal, id);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PostMapping("/{id}/clone")
    public ResponseEntity<CreateIssueResponse> clone(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        String issueKey = issueService.clone(principal, id);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new CreateIssueResponse(issueKey, data));
    }

    @PostMapping("/{id}/comments")
    public CreateCommentResponse comment(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody IssueDtos.CommentRequest request
    ) {
        UUID commentId = issueService.addComment(principal, id, request.body());
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return new CreateCommentResponse(commentId, data);
    }

    @PutMapping("/{id}/comments/{commentId}")
    public BootstrapDto editComment(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @PathVariable UUID commentId,
            @Valid @RequestBody IssueDtos.CommentRequest request
    ) {
        issueService.editComment(principal, id, commentId, request.body());
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @DeleteMapping("/{id}/comments/{commentId}")
    public BootstrapDto deleteComment(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @PathVariable UUID commentId
    ) {
        issueService.deleteComment(principal, id, commentId);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PostMapping("/{id}/rank")
    public BootstrapDto rank(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @RequestBody IssueDtos.RankRequest request
    ) {
        issueService.rank(principal, id, request.beforeId());
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @DeleteMapping("/{id}")
    public BootstrapDto delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        issueService.delete(principal, id);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }
}

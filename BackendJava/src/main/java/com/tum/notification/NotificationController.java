package com.tum.notification;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api")
public class NotificationController {

    private final NotificationService notificationService;
    private final IssueRepository issueRepository;
    private final UserRepository userRepository;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public NotificationController(
            NotificationService notificationService,
            IssueRepository issueRepository,
            UserRepository userRepository,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.notificationService = notificationService;
        this.issueRepository = issueRepository;
        this.userRepository = userRepository;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @PostMapping("/issues/{issueId}/watch")
    @Transactional
    public BootstrapDto watch(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId
    ) {
        Issue issue = issue(principal, issueId);
        User user = userRepository.findById(principal.userId()).orElseThrow();
        notificationService.watch(issue, user);
        return snapshot(principal);
    }

    @DeleteMapping("/issues/{issueId}/watch")
    @Transactional
    public BootstrapDto unwatch(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId
    ) {
        Issue issue = issue(principal, issueId);
        User user = userRepository.findById(principal.userId()).orElseThrow();
        notificationService.unwatch(issue, user);
        return snapshot(principal);
    }

    @PostMapping("/notifications/{notificationId}/read")
    @Transactional
    public BootstrapDto markRead(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID notificationId
    ) {
        notificationService.markRead(principal, notificationId);
        return snapshot(principal);
    }

    @PostMapping("/notifications/read-all")
    @Transactional
    public BootstrapDto markAllRead(@AuthenticationPrincipal AuthPrincipal principal) {
        notificationService.markAllRead(principal);
        return snapshot(principal);
    }

    @PostMapping("/notifications/{notificationId}/archive")
    @Transactional
    public BootstrapDto archive(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID notificationId
    ) {
        notificationService.archive(principal, notificationId);
        return snapshot(principal);
    }

    @PostMapping("/notifications/archive-all")
    @Transactional
    public BootstrapDto archiveAll(@AuthenticationPrincipal AuthPrincipal principal) {
        notificationService.archiveAll(principal);
        return snapshot(principal);
    }

    private Issue issue(AuthPrincipal principal, UUID issueId) {
        return issueRepository.findInWorkspace(issueId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La tarea no existe."));
    }

    private BootstrapDto snapshot(AuthPrincipal principal) {
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }
}

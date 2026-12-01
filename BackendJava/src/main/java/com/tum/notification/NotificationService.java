package com.tum.notification;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.issue.IssueWatcher;
import com.tum.issue.IssueWatcherId;
import com.tum.issue.IssueWatcherRepository;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final IssueWatcherRepository watcherRepository;
    private final IssueRepository issueRepository;
    private final UserRepository userRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final NotificationPreferenceService preferenceService;
    private final NotificationEmailService emailService;

    public NotificationService(
            NotificationRepository notificationRepository,
            IssueWatcherRepository watcherRepository,
            IssueRepository issueRepository,
            UserRepository userRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            NotificationPreferenceService preferenceService,
            NotificationEmailService emailService
    ) {
        this.notificationRepository = notificationRepository;
        this.watcherRepository = watcherRepository;
        this.issueRepository = issueRepository;
        this.userRepository = userRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.preferenceService = preferenceService;
        this.emailService = emailService;
    }

    @Transactional
    public void watch(Issue issue, User user) {
        if (watcherRepository.existsByIdIssueIdAndIdUserId(issue.getId(), user.getId())) return;
        IssueWatcher watcher = new IssueWatcher();
        watcher.setId(new IssueWatcherId(issue.getId(), user.getId()));
        watcher.setIssue(issue);
        watcher.setUser(user);
        watcher.setCreatedAt(Instant.now());
        watcherRepository.save(watcher);
    }

    @Transactional
    public void unwatch(Issue issue, User user) {
        watcherRepository.deleteByIdIssueIdAndIdUserId(issue.getId(), user.getId());
    }

    @Transactional
    public void initializeWatchers(Issue issue, User reporter, User assignee) {
        watch(issue, reporter);
        if (assignee != null && !assignee.getId().equals(reporter.getId())) {
            watch(issue, assignee);
        }
    }

    @Transactional
    public void notifyAssignment(User actor, Issue issue, User assignee) {
        if (assignee == null || assignee.getId().equals(actor.getId())) return;
        watch(issue, assignee);
        create(
                issue,
                assignee,
                actor,
                "assigned",
                actor.getName() + " te asignó " + issue.getKey() + " · " + issue.getTitle()
        );
    }

    @Transactional
    public void notifyComment(User actor, Issue issue, String body) {
        Set<UUID> mentioned = new HashSet<>();
        String normalized = body.toLowerCase(Locale.ROOT);
        for (var membership : workspaceMemberRepository.findAllByWorkspaceId(issue.getProject().getWorkspace().getId())) {
            User member = membership.getUser();
            if (member.getId().equals(actor.getId())) continue;
            boolean isMentioned = normalized.contains("@" + member.getName().toLowerCase(Locale.ROOT))
                    || normalized.contains("@" + member.getEmail().toLowerCase(Locale.ROOT));
            if (!isMentioned) continue;
            mentioned.add(member.getId());
            watch(issue, member);
            create(
                    issue,
                    member,
                    actor,
                    "mention",
                    actor.getName() + " te mencionó en " + issue.getKey() + " · " + issue.getTitle()
            );
        }

        for (IssueWatcher watcher : watcherRepository.findAllByIdIssueId(issue.getId())) {
            if (watcher.getUser().getId().equals(actor.getId())
                    || mentioned.contains(watcher.getUser().getId())) continue;
            create(
                    issue,
                    watcher.getUser(),
                    actor,
                    "comment",
                    actor.getName() + " comentó en " + issue.getKey() + " · " + issue.getTitle()
            );
        }
    }

    @Transactional
    public void notifyWatchers(User actor, Issue issue, String type, String message) {
        for (IssueWatcher watcher : watcherRepository.findAllByIdIssueId(issue.getId())) {
            if (!watcher.getUser().getId().equals(actor.getId())) {
                create(issue, watcher.getUser(), actor, type, message);
            }
        }
    }

    @Transactional
    public void markRead(AuthPrincipal principal, UUID notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La notificación no existe."));
        if (!notification.getUser().getId().equals(principal.userId())
                || !notification.getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "La notificación no existe.");
        }
        if (notification.getReadAt() == null) notification.setReadAt(Instant.now());
    }

    @Transactional
    public void markAllRead(AuthPrincipal principal) {
        Instant now = Instant.now();
        List<Notification> notifications =
                notificationRepository.findAllByUserIdAndReadAtIsNull(principal.userId());
        for (Notification notification : notifications) {
            if (notification.getWorkspace().getId().equals(principal.workspaceId())) {
                notification.setReadAt(now);
            }
        }
    }

    @Transactional
    public void archive(AuthPrincipal principal, UUID notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La notificación no existe."));
        if (!notification.getUser().getId().equals(principal.userId())
                || !notification.getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "La notificación no existe.");
        }
        if (notification.getArchivedAt() == null) {
            notification.setArchivedAt(Instant.now());
            notification.setReadAt(notification.getReadAt() == null ? Instant.now() : notification.getReadAt());
        }
    }

    @Transactional
    public void archiveAll(AuthPrincipal principal) {
        Instant now = Instant.now();
        for (Notification notification : notificationRepository.findAllByUserId(principal.userId())) {
            if (notification.getWorkspace().getId().equals(principal.workspaceId())) {
                notification.setArchivedAt(now);
                if (notification.getReadAt() == null) notification.setReadAt(now);
            }
        }
    }

    private void create(Issue issue, User recipient, User actor, String type, String message) {
        if (recipient == null || actor == null || recipient.getId().equals(actor.getId())) return;
        Notification notification = new Notification();
        notification.setWorkspace(issue.getProject().getWorkspace());
        notification.setUser(recipient);
        notification.setIssue(issue);
        notification.setActor(actor);
        notification.setType(type);
        notification.setMessage(message.length() > 500 ? message.substring(0, 500) : message);
        notification.setCreatedAt(Instant.now());
        notificationRepository.save(notification);

        if (preferenceService.allowsEmail(recipient, type)) {
            emailService.send(
                    recipient.getEmail(),
                    recipient.getName(),
                    actor.getName(),
                    issue.getProject().getKey(),
                    issue.getProject().getName(),
                    issue.getKey(),
                    issue.getTitle(),
                    type,
                    notification.getMessage()
            );
        }
    }
}

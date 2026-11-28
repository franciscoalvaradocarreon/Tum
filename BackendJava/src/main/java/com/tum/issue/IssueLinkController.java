package com.tum.issue;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.project.ProjectAccessService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/issues/{issueId}/links")
public class IssueLinkController {

    private final IssueRepository issueRepository;
    private final IssueLinkRepository linkRepository;
    private final ProjectAccessService projectAccess;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public IssueLinkController(
            IssueRepository issueRepository,
            IssueLinkRepository linkRepository,
            ProjectAccessService projectAccess,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.issueRepository = issueRepository;
        this.linkRepository = linkRepository;
        this.projectAccess = projectAccess;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @PostMapping
    @Transactional
    public BootstrapDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId,
            @Valid @RequestBody CreateLinkRequest request
    ) {
        Issue source = issue(principal, issueId);
        projectAccess.requireEditor(source.getProject().getId(), principal.userId());

        Issue target = issue(principal, request.targetId());
        if (source.getId().equals(target.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Una tarea no puede enlazarse consigo misma.");
        }
        if (!source.getProject().getId().equals(target.getProject().getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Por ahora los enlaces deben ser del mismo proyecto.");
        }
        if (linkRepository.existsBySourceIdAndTargetIdAndType(source.getId(), target.getId(), request.type())) {
            throw new ApiException(HttpStatus.CONFLICT, "Ese enlace ya existe.");
        }

        IssueLink link = new IssueLink();
        link.setSource(source);
        link.setTarget(target);
        link.setType(request.type());
        link.setCreatedAt(Instant.now());
        linkRepository.save(link);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @DeleteMapping("/{linkId}")
    @Transactional
    public BootstrapDto delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId,
            @PathVariable UUID linkId
    ) {
        IssueLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El enlace no existe."));

        Issue source = link.getSource();
        if (!source.getId().equals(issueId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El enlace no pertenece a esa tarea.");
        }
        if (!source.getProject().getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El enlace no existe.");
        }
        projectAccess.requireEditor(source.getProject().getId(), principal.userId());
        linkRepository.delete(link);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    private Issue issue(AuthPrincipal principal, UUID issueId) {
        return issueRepository.findInWorkspace(issueId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La tarea no existe."));
    }

    public record CreateLinkRequest(
            @NotNull(message = "Elige una tarea.") UUID targetId,
            @NotNull(message = "Elige un tipo de enlace.") IssueLinkType type
    ) {
    }
}

package com.tum.snapshot;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class Dtos {

    private Dtos() {
    }

    public record SessionUserDto(
            UUID id,
            String name,
            String email,
            String initials,
            String role,
            String tone,
            boolean mfaEnabled,
            boolean crmEnabled,
            String crmRole
    ) {
    }

    public record MemberDto(
            UUID id,
            String name,
            String initials,
            String role,
            String tone,
            String email,
            boolean supportAgent
    ) {
    }

    public record WorkspaceDto(UUID id, String name, String role) {
    }

    public record ProjectMemberDto(UUID userId, String role) {
    }

    public record ProjectStatusDto(
            UUID id,
            String name,
            String legacyStatus,
            int position,
            Integer wipLimit
    ) {
    }

    public record ProjectIssueTypeDto(
            UUID id,
            String name,
            String baseType,
            int position
    ) {
    }

    public record ProjectVersionDto(
            UUID id,
            String name,
            String description,
            java.time.LocalDate startDate,
            java.time.LocalDate releaseDate,
            boolean released,
            int position
    ) {
    }

    public record ProjectComponentDto(
            UUID id,
            String name,
            String description
    ) {
    }

    public record StatusTransitionDto(
            UUID fromStatusId,
            UUID toStatusId
    ) {
    }

    public record NotificationDto(
            UUID id,
            UUID issueId,
            String issueKey,
            UUID actorId,
            String type,
            String message,
            Instant createdAt,
            Instant readAt,
            Instant archivedAt
    ) {
    }

    public record ProjectDto(
            UUID id,
            String key,
            String name,
            String description,
            UUID leadId,
            String role,
            boolean archived,
            String boardType,
            boolean privateProject,
            List<ProjectMemberDto> members,
            List<ProjectStatusDto> statuses,
            List<ProjectVersionDto> versions,
            List<ProjectComponentDto> components,
            List<StatusTransitionDto> transitions,
            List<ProjectIssueTypeDto> issueTypes
    ) {
    }

    public record SprintDto(
            UUID id,
            UUID projectId,
            String name,
            String theme,
            Instant start,
            Instant end,
            String state,
            int committed,
            Instant closedAt
    ) {
    }

    public record CommentDto(
            UUID id,
            UUID authorId,
            String body,
            Instant createdAt,
            Instant editedAt
    ) {
    }

    public record IssueDto(
            UUID id,
            String key,
            UUID projectId,
            UUID sprintId,
            UUID epicId,
            UUID parentId,
            UUID columnId,
            UUID versionId,
            UUID componentId,
            UUID issueTypeId,
            boolean watching,
            String title,
            String description,
            String type,
            String status,
            String priority,
            UUID assigneeId,
            UUID reporterId,
            int points,
            long rank,
            List<String> labels,
            Instant createdAt,
            Instant updatedAt,
            Instant resolvedAt,
            String recurrence,
            List<CommentDto> comments,
            java.time.LocalDate startDate,
            java.time.LocalDate dueDate,
            java.time.LocalDate baselineStartDate,
            java.time.LocalDate baselineDueDate
    ) {
    }

    public record IssueLinkDto(
            UUID id,
            UUID sourceId,
            UUID targetId,
            String type
    ) {
    }

    public record IssueHistoryDto(
            UUID id,
            UUID issueId,
            String issueKey,
            UUID actorId,
            String field,
            String oldValue,
            String newValue,
            Instant createdAt
    ) {
    }

    public record BootstrapDto(
            SessionUserDto user,
            WorkspaceDto workspace,
            List<WorkspaceDto> workspaces,
            List<MemberDto> members,
            List<ProjectDto> projects,
            List<SprintDto> sprints,
            List<IssueDto> issues,
            List<IssueLinkDto> links,
            List<IssueHistoryDto> history,
            List<NotificationDto> notifications
    ) {
    }

    public record AuthResponse(
            String token,
            String refreshToken,
            BootstrapDto data,
            boolean mfaRequired,
            String mfaToken
    ) {
        public AuthResponse(String token, String refreshToken, BootstrapDto data) {
            this(token, refreshToken, data, false, null);
        }
    }

    public record CreateIssueResponse(String issueKey, BootstrapDto data) {
    }

    public record CreateCommentResponse(UUID commentId, BootstrapDto data) {
    }
}

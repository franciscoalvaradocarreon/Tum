package com.tum.seed;

import java.util.List;

public record DemoSeedData(
        int version,
        String currentUserId,
        String currentProjectId,
        List<ProjectSeed> projects,
        List<MemberSeed> members,
        List<SprintSeed> sprints,
        List<IssueSeed> issues
) {

    public record ProjectSeed(
            String id,
            String key,
            String name,
            String description,
            String leadId
    ) {
    }

    public record MemberSeed(
            String id,
            String name,
            String initials,
            String role,
            String tone
    ) {
    }

    public record SprintSeed(
            String id,
            String projectId,
            String name,
            String theme,
            String start,
            String end,
            String state,
            int committed,
            String closedAt
    ) {
    }

    public record IssueSeed(
            String id,
            String key,
            String projectId,
            String sprintId,
            String title,
            String description,
            String type,
            String status,
            String priority,
            String assigneeId,
            String reporterId,
            int points,
            List<String> labels,
            String createdAt,
            String updatedAt,
            String resolvedAt,
            List<CommentSeed> comments
    ) {
    }

    public record CommentSeed(
            String id,
            String authorId,
            String body,
            String createdAt
    ) {
    }
}

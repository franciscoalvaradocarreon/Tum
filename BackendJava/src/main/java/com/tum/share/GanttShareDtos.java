package com.tum.share;

import java.time.Instant;
import java.util.List;

public final class GanttShareDtos {

    private GanttShareDtos() {
    }

    public record LinkStatus(boolean active, Instant createdAt, Instant expiresAt) {
    }

    public record CreatedLink(String token, Instant expiresAt) {
    }

    public record Snapshot(
            String projectKey,
            String projectName,
            String boardType,
            Instant generatedAt,
            int undatedCount,
            List<Group> groups
    ) {
    }

    public record Group(String label, String description, List<Task> tasks) {
    }

    public record Task(
            String key,
            String title,
            String status,
            String priority,
            int points,
            String startDate,
            String dueDate
    ) {
    }
}

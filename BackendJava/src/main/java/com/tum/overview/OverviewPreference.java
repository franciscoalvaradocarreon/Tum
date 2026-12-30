package com.tum.overview;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "overview_preferences",
        uniqueConstraints = @UniqueConstraint(
                name = "overview_preferences_user_workspace_unique",
                columnNames = {"user_id", "workspace_id"}
        )
)
@Getter
@Setter
@NoArgsConstructor
public class OverviewPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "widget_order", nullable = false, length = 1000)
    private String widgetOrder = "";

    @Column(name = "hidden_widgets", nullable = false, length = 500)
    private String hiddenWidgets = "";

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}

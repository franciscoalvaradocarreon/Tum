package com.tum.calendar;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workspace_calendars")
@Getter
@Setter
@NoArgsConstructor
public class WorkspaceCalendar {
    @Id
    @Column(name = "workspace_id")
    private UUID workspaceId;

    @Column(name = "working_days", nullable = false, length = 20)
    private String workingDays = "1,2,3,4,5";

    @Column(name = "hours_per_day", nullable = false)
    private BigDecimal hoursPerDay = BigDecimal.valueOf(8);

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}

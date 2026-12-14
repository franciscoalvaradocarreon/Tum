package com.tum.calendar;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface WorkspaceCalendarRepository extends JpaRepository<WorkspaceCalendar, UUID> {
}

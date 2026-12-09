package com.tum.ticket;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.*;
import java.time.temporal.ChronoUnit;

@Service
public class TicketSlaCalculator {
    private final LocalTime start;
    private final LocalTime end;
    private final ZoneId zone;

    public TicketSlaCalculator(
            @Value("${app.tickets.business-start:09:00}") String start,
            @Value("${app.tickets.business-end:18:00}") String end,
            @Value("${app.tickets.timezone:America/Mexico_City}") String zone
    ) {
        this.start = LocalTime.parse(start);
        this.end = LocalTime.parse(end);
        this.zone = ZoneId.of(zone);
    }

    public Instant dueAt(Instant created, int minutes) {
        ZonedDateTime cursor = created.atZone(zone);
        int remaining = minutes;
        while (remaining > 0) {
            cursor = nextWorkingStart(cursor);
            ZonedDateTime endOfDay = cursor.toLocalDate().atTime(end).atZone(zone);
            if (!cursor.isBefore(endOfDay)) {
                cursor = nextWorkingStart(cursor.toLocalDate().plusDays(1).atTime(start).atZone(zone));
                continue;
            }
            long available = Math.max(1, Duration.between(cursor, endOfDay).toMinutes());
            int take = (int) Math.min(remaining, available);
            cursor = cursor.plusMinutes(take);
            remaining -= take;
            if (remaining > 0) {
                cursor = nextWorkingStart(cursor.toLocalDate().plusDays(1).atTime(start).atZone(zone));
            }
        }
        return cursor.toInstant();
    }

    public Instant warningAt(Instant due, int minutes) {
        return due.minus(Math.max(1, minutes / 5L), ChronoUnit.MINUTES);
    }

    public Instant addPause(Instant due, Instant pausedAt, Instant resumedAt) {
        return due.plus(Duration.between(pausedAt, resumedAt));
    }

    private ZonedDateTime nextWorkingStart(ZonedDateTime value) {
        ZonedDateTime cursor = value;
        while (true) {
            DayOfWeek day = cursor.getDayOfWeek();
            if (day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY) {
                cursor = cursor.plusDays(1).with(start);
                continue;
            }
            if (cursor.toLocalTime().isBefore(start)) return cursor.with(start);
            if (!cursor.toLocalTime().isBefore(end)) {
                cursor = cursor.plusDays(1).with(start);
                continue;
            }
            return cursor;
        }
    }
}

package com.tum.calendar;

import com.tum.auth.AuthPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/calendar")
public class CalendarController {
    private final CalendarService service;

    public CalendarController(CalendarService service) {
        this.service = service;
    }

    @GetMapping
    public List<Integer> get(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.workingDays(principal);
    }

    @PutMapping
    public List<Integer> update(@AuthenticationPrincipal AuthPrincipal principal, @RequestBody List<Integer> days) {
        return service.update(principal, days);
    }

    @GetMapping("/settings")
    public com.tum.calendar.CalendarService.Settings settings(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.settings(principal);
    }

    @PutMapping("/settings")
    public com.tum.calendar.CalendarService.Settings updateSettings(@AuthenticationPrincipal AuthPrincipal principal, @RequestBody UpdateSettingsRequest request) {
        return service.updateHours(principal, request.hoursPerDay(), request.workingDays());
    }

    public record UpdateSettingsRequest(double hoursPerDay, List<Integer> workingDays) {}

}

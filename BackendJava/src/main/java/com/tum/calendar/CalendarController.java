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
}

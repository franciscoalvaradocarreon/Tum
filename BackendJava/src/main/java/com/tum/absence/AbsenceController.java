package com.tum.absence;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/absences")
public class AbsenceController {
    private final AbsenceService service;

    public AbsenceController(AbsenceService service) {
        this.service = service;
    }

    @GetMapping
    public List<AbsenceDtos.AbsenceDto> list(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.list(principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AbsenceDtos.AbsenceDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody AbsenceDtos.CreateAbsenceRequest request
    ) {
        return service.create(principal, request);
    }
}

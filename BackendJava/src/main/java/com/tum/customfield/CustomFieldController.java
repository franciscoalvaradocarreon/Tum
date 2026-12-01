package com.tum.customfield;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class CustomFieldController {

    private final CustomFieldService service;

    public CustomFieldController(CustomFieldService service) {
        this.service = service;
    }

    @GetMapping("/projects/{projectId}/custom-fields")
    public List<CustomFieldDtos.CustomFieldDto> fields(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId
    ) {
        return service.fields(principal, projectId);
    }

    @PostMapping("/projects/{projectId}/custom-fields")
    @ResponseStatus(HttpStatus.CREATED)
    public CustomFieldDtos.CustomFieldDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody CustomFieldDtos.FieldRequest request
    ) {
        return service.create(principal, projectId, request);
    }

    @PatchMapping("/projects/{projectId}/custom-fields/{fieldId}")
    public CustomFieldDtos.CustomFieldDto update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID fieldId,
            @Valid @RequestBody CustomFieldDtos.FieldRequest request
    ) {
        return service.update(principal, projectId, fieldId, request);
    }

    @DeleteMapping("/projects/{projectId}/custom-fields/{fieldId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID fieldId
    ) {
        service.delete(principal, projectId, fieldId);
    }

    @GetMapping("/issues/{issueId}/custom-values")
    public Map<UUID, String> values(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId
    ) {
        return service.values(principal, issueId);
    }

    @PutMapping("/issues/{issueId}/custom-values")
    public Map<UUID, String> updateValues(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId,
            @RequestBody CustomFieldDtos.ValuesRequest request
    ) {
        return service.updateValues(principal, issueId, request.values());
    }
}

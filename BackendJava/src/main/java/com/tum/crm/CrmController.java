package com.tum.crm;

import com.tum.auth.AuthPrincipal;
import com.tum.crm.CrmDtos.AccountRequest;
import com.tum.crm.CrmDtos.ActivityRequest;
import com.tum.crm.CrmDtos.ContactRequest;
import com.tum.crm.CrmDtos.CreateOpportunityRequest;
import com.tum.crm.CrmDtos.CrmBootstrapDto;
import com.tum.crm.CrmDtos.CrmMemberRoleRequest;
import com.tum.crm.CrmDtos.CrmSettingsRequest;
import com.tum.crm.CrmDtos.LeadConvertRequest;
import com.tum.crm.CrmDtos.LeadRequest;
import com.tum.crm.CrmDtos.NoteRequest;
import com.tum.crm.CrmDtos.NoteUpdateRequest;
import com.tum.crm.CrmDtos.UpdateOpportunityRequest;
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

import java.util.UUID;

@RestController
@RequestMapping("/api/crm")
public class CrmController {

    private final CrmService crmService;

    public CrmController(CrmService crmService) {
        this.crmService = crmService;
    }

    @GetMapping
    public CrmBootstrapDto snapshot(@AuthenticationPrincipal AuthPrincipal principal) {
        return crmService.snapshot(principal);
    }

    @PatchMapping("/settings")
    public CrmBootstrapDto updateSettings(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody CrmSettingsRequest request
    ) {
        return crmService.updateSettings(principal, request);
    }

    @PatchMapping("/members/{userId}")
    public CrmBootstrapDto updateMemberRole(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID userId,
            @Valid @RequestBody CrmMemberRoleRequest request
    ) {
        return crmService.updateMemberRole(principal, userId, request);
    }

    @PostMapping("/accounts")
    @ResponseStatus(HttpStatus.CREATED)
    public CrmBootstrapDto createAccount(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody AccountRequest request
    ) {
        return crmService.createAccount(principal, request);
    }

    @PutMapping("/accounts/{id}")
    public CrmBootstrapDto updateAccount(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody AccountRequest request
    ) {
        return crmService.updateAccount(principal, id, request);
    }

    @DeleteMapping("/accounts/{id}")
    public CrmBootstrapDto deleteAccount(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        return crmService.deleteAccount(principal, id);
    }

    @PostMapping("/contacts")
    @ResponseStatus(HttpStatus.CREATED)
    public CrmBootstrapDto createContact(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody ContactRequest request
    ) {
        return crmService.createContact(principal, request);
    }

    @PutMapping("/contacts/{id}")
    public CrmBootstrapDto updateContact(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ContactRequest request
    ) {
        return crmService.updateContact(principal, id, request);
    }

    @DeleteMapping("/contacts/{id}")
    public CrmBootstrapDto deleteContact(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        return crmService.deleteContact(principal, id);
    }

    @PostMapping("/leads")
    @ResponseStatus(HttpStatus.CREATED)
    public CrmBootstrapDto createLead(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody LeadRequest request
    ) {
        return crmService.createLead(principal, request);
    }

    @PutMapping("/leads/{id}")
    public CrmBootstrapDto updateLead(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody LeadRequest request
    ) {
        return crmService.updateLead(principal, id, request);
    }

    @PostMapping("/leads/{id}/convert")
    public CrmBootstrapDto convertLead(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) LeadConvertRequest request
    ) {
        return crmService.convertLead(principal, id, request);
    }

    @DeleteMapping("/leads/{id}")
    public CrmBootstrapDto deleteLead(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        return crmService.deleteLead(principal, id);
    }

    @PostMapping("/opportunities")
    @ResponseStatus(HttpStatus.CREATED)
    public CrmBootstrapDto createOpportunity(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody CreateOpportunityRequest request
    ) {
        return crmService.createOpportunity(principal, request);
    }

    @PutMapping("/opportunities/{id}")
    public CrmBootstrapDto updateOpportunity(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateOpportunityRequest request
    ) {
        return crmService.updateOpportunity(principal, id, request);
    }

    @DeleteMapping("/opportunities/{id}")
    public CrmBootstrapDto deleteOpportunity(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        return crmService.deleteOpportunity(principal, id);
    }

    @PostMapping("/activities")
    @ResponseStatus(HttpStatus.CREATED)
    public CrmBootstrapDto createActivity(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody ActivityRequest request
    ) {
        return crmService.createActivity(principal, request);
    }

    @PutMapping("/activities/{id}")
    public CrmBootstrapDto updateActivity(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ActivityRequest request
    ) {
        return crmService.updateActivity(principal, id, request);
    }

    @DeleteMapping("/activities/{id}")
    public CrmBootstrapDto deleteActivity(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        return crmService.deleteActivity(principal, id);
    }

    @PostMapping("/notes")
    public CrmBootstrapDto createNote(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody NoteRequest request
    ) {
        return crmService.createNote(principal, request);
    }

    @PutMapping("/notes/{id}")
    public CrmBootstrapDto updateNote(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody NoteUpdateRequest request
    ) {
        return crmService.updateNote(principal, id, request);
    }

    @DeleteMapping("/notes/{id}")
    public CrmBootstrapDto deleteNote(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        return crmService.deleteNote(principal, id);
    }
}

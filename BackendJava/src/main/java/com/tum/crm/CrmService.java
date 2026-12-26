package com.tum.crm;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.crm.CrmDtos.AccountRequest;
import com.tum.crm.CrmDtos.ActivityRequest;
import com.tum.crm.CrmDtos.ContactRequest;
import com.tum.crm.CrmDtos.CreateOpportunityRequest;
import com.tum.crm.CrmDtos.CrmAccountDto;
import com.tum.crm.CrmDtos.CrmActivityDto;
import com.tum.crm.CrmDtos.CrmBootstrapDto;
import com.tum.crm.CrmDtos.CrmContactDto;
import com.tum.crm.CrmDtos.CrmLeadDto;
import com.tum.crm.CrmDtos.CrmMemberDto;
import com.tum.crm.CrmDtos.CrmNoteDto;
import com.tum.crm.CrmDtos.CrmOpportunityDto;
import com.tum.crm.CrmDtos.CrmOpportunityMovementDto;
import com.tum.crm.CrmDtos.LeadConvertRequest;
import com.tum.crm.CrmDtos.LeadRequest;
import com.tum.crm.CrmDtos.NoteRequest;
import com.tum.crm.CrmDtos.NoteUpdateRequest;
import com.tum.crm.CrmDtos.UpdateOpportunityRequest;
import com.tum.crm.CrmDtos.CrmMemberRoleRequest;
import com.tum.crm.CrmDtos.CrmSettingsRequest;
import com.tum.events.WorkspaceEventsService;
import com.tum.project.BoardType;
import com.tum.project.Project;
import com.tum.project.ProjectDtos;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.user.User;
import com.tum.workspace.CrmRole;
import com.tum.workspace.MemberRole;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class CrmService {

    private final CrmAccessService accessService;
    private final CrmAccountRepository accountRepository;
    private final CrmContactRepository contactRepository;
    private final CrmLeadRepository leadRepository;
    private final CrmOpportunityRepository opportunityRepository;
    private final CrmActivityRepository activityRepository;
    private final CrmNoteRepository noteRepository;
    private final CrmOpportunityMovementRepository movementRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final ProjectService projectService;
    private final ProjectRepository projectRepository;
    private final WorkspaceEventsService eventsService;

    public CrmService(
            CrmAccessService accessService,
            CrmAccountRepository accountRepository,
            CrmContactRepository contactRepository,
            CrmLeadRepository leadRepository,
            CrmOpportunityRepository opportunityRepository,
            CrmActivityRepository activityRepository,
            CrmNoteRepository noteRepository,
            CrmOpportunityMovementRepository movementRepository,
            WorkspaceMemberRepository memberRepository,
            ProjectService projectService,
            ProjectRepository projectRepository,
            WorkspaceEventsService eventsService
    ) {
        this.accessService = accessService;
        this.accountRepository = accountRepository;
        this.contactRepository = contactRepository;
        this.leadRepository = leadRepository;
        this.opportunityRepository = opportunityRepository;
        this.activityRepository = activityRepository;
        this.noteRepository = noteRepository;
        this.movementRepository = movementRepository;
        this.memberRepository = memberRepository;
        this.projectService = projectService;
        this.projectRepository = projectRepository;
        this.eventsService = eventsService;
    }

    @Transactional(readOnly = true)
    public CrmBootstrapDto snapshot(AuthPrincipal principal) {
        CrmAccessService.Access access = accessService.load(principal);
        if (!access.workspace().isCrmEnabled()) {
            if (access.role() != CrmRole.responsable) {
                throw new ApiException(HttpStatus.FORBIDDEN, "El CRM no est\u00e1 activo en este espacio de trabajo.");
            }
            return buildSnapshot(access);
        }
        if (access.role() == CrmRole.ninguno) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No tienes acceso al CRM de este espacio.");
        }
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateSettings(AuthPrincipal principal, CrmSettingsRequest request) {
        CrmAccessService.Access access = accessService.requireOwner(principal);
        access.workspace().setCrmEnabled(Boolean.TRUE.equals(request.enabled()));
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateMemberRole(AuthPrincipal principal, UUID userId, CrmMemberRoleRequest request) {
        CrmAccessService.Access access = accessService.requireManager(principal);
        WorkspaceMember target = memberRepository.findByWorkspaceIdAndUserId(access.workspace().getId(), userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La persona no pertenece a este espacio."));
        if (target.getRole() == MemberRole.owner) {
            throw new ApiException(HttpStatus.CONFLICT, "El propietario siempre es responsable del CRM.");
        }
        if (target.getUser().getId().equals(access.user().getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "No puedes cambiar tu propio rol CRM.");
        }
        target.setCrmRole(request.role() == null ? CrmRole.ninguno : request.role());
        memberRepository.save(target);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(accessService.load(principal));
    }

    // Accounts

    @Transactional
    public CrmBootstrapDto createAccount(AuthPrincipal principal, AccountRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        Instant now = Instant.now();
        CrmAccount account = new CrmAccount();
        account.setWorkspace(access.workspace());
        account.setName(request.name().trim());
        account.setWebsite(clean(request.website()));
        account.setIndustry(clean(request.industry()));
        account.setPhone(clean(request.phone()));
        account.setDescription(clean(request.description()));
        account.setOwner(resolveOwner(access, request.ownerId(), null, access.user()));
        account.setCreatedBy(access.user());
        account.setCreatedAt(now);
        account.setUpdatedAt(now);
        accountRepository.save(account);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateAccount(AuthPrincipal principal, UUID id, AccountRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmAccount account = requireAccount(access.workspace().getId(), id);
        account.setName(request.name().trim());
        account.setWebsite(clean(request.website()));
        account.setIndustry(clean(request.industry()));
        account.setPhone(clean(request.phone()));
        account.setDescription(clean(request.description()));
        if (request.ownerId() != null) {
            account.setOwner(accessService.requireWorkspaceUser(access, request.ownerId()));
        }
        account.setUpdatedAt(Instant.now());
        accountRepository.save(account);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto deleteAccount(AuthPrincipal principal, UUID id) {
        CrmAccessService.Access access = accessService.requireManager(principal);
        CrmAccount account = requireAccount(access.workspace().getId(), id);
        if (opportunityRepository.countByWorkspaceIdAndAccountId(access.workspace().getId(), id) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "La cuenta tiene oportunidades. Elim\u00ednalas o mu\u00e9velas primero.");
        }
        contactRepository.clearAccount(id);
        deleteTargetTrail(access.workspace().getId(), CrmTargetType.cuenta, id);
        accountRepository.delete(account);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    // Contacts

    @Transactional
    public CrmBootstrapDto createContact(AuthPrincipal principal, ContactRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        Instant now = Instant.now();
        CrmContact contact = new CrmContact();
        contact.setWorkspace(access.workspace());
        contact.setAccount(request.accountId() == null ? null : requireAccount(access.workspace().getId(), request.accountId()));
        contact.setName(request.name().trim());
        contact.setEmail(clean(request.email()));
        contact.setPhone(clean(request.phone()));
        contact.setJobTitle(clean(request.jobTitle()));
        contact.setNotes(clean(request.notes()));
        contact.setCreatedBy(access.user());
        contact.setCreatedAt(now);
        contact.setUpdatedAt(now);
        contactRepository.save(contact);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateContact(AuthPrincipal principal, UUID id, ContactRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmContact contact = requireContact(access.workspace().getId(), id);
        contact.setAccount(request.accountId() == null ? null : requireAccount(access.workspace().getId(), request.accountId()));
        contact.setName(request.name().trim());
        contact.setEmail(clean(request.email()));
        contact.setPhone(clean(request.phone()));
        contact.setJobTitle(clean(request.jobTitle()));
        contact.setNotes(clean(request.notes()));
        contact.setUpdatedAt(Instant.now());
        contactRepository.save(contact);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto deleteContact(AuthPrincipal principal, UUID id) {
        CrmAccessService.Access access = accessService.requireManager(principal);
        CrmContact contact = requireContact(access.workspace().getId(), id);
        opportunityRepository.clearContact(id);
        deleteTargetTrail(access.workspace().getId(), CrmTargetType.contacto, id);
        contactRepository.delete(contact);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    // Leads

    @Transactional
    public CrmBootstrapDto createLead(AuthPrincipal principal, LeadRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        Instant now = Instant.now();
        CrmLead lead = new CrmLead();
        lead.setWorkspace(access.workspace());
        lead.setName(request.name().trim());
        lead.setCompany(clean(request.company()));
        lead.setEmail(clean(request.email()));
        lead.setPhone(clean(request.phone()));
        lead.setSource(clean(request.source()));
        lead.setStatus(request.status() == null ? CrmLeadStatus.nuevo : request.status());
        if (lead.getStatus() == CrmLeadStatus.convertido) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Usa la acci\u00f3n Convertir para marcar un lead como convertido.");
        }
        lead.setOwner(resolveOwner(access, request.ownerId(), null, access.user()));
        lead.setNotes(clean(request.notes()));
        lead.setCreatedBy(access.user());
        lead.setCreatedAt(now);
        lead.setUpdatedAt(now);
        leadRepository.save(lead);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateLead(AuthPrincipal principal, UUID id, LeadRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmLead lead = requireLead(access.workspace().getId(), id);
        CrmLeadStatus nextStatus = request.status() == null ? lead.getStatus() : request.status();
        if (lead.getStatus() == CrmLeadStatus.convertido) {
            nextStatus = CrmLeadStatus.convertido;
        } else if (nextStatus == CrmLeadStatus.convertido) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Usa la acci\u00f3n Convertir para marcar un lead como convertido.");
        }
        lead.setName(request.name().trim());
        lead.setCompany(clean(request.company()));
        lead.setEmail(clean(request.email()));
        lead.setPhone(clean(request.phone()));
        lead.setSource(clean(request.source()));
        lead.setStatus(nextStatus);
        if (request.ownerId() != null) {
            lead.setOwner(accessService.requireWorkspaceUser(access, request.ownerId()));
        }
        lead.setNotes(clean(request.notes()));
        lead.setUpdatedAt(Instant.now());
        leadRepository.save(lead);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto convertLead(AuthPrincipal principal, UUID id, LeadConvertRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmLead lead = requireLead(access.workspace().getId(), id);
        if (lead.getStatus() == CrmLeadStatus.convertido && lead.getConvertedOpportunity() != null) {
            return buildSnapshot(access);
        }
        LeadConvertRequest conversion = request == null ? new LeadConvertRequest(null, null, null) : request;
        Instant now = Instant.now();
        String accountName = lead.getCompany().isBlank() ? lead.getName() : lead.getCompany();
        CrmAccount account = accountRepository.findFirstByWorkspaceIdAndNameIgnoreCase(access.workspace().getId(), accountName)
                .orElseGet(() -> {
                    CrmAccount created = new CrmAccount();
                    created.setWorkspace(access.workspace());
                    created.setName(accountName);
                    created.setPhone(lead.getPhone());
                    created.setDescription("Cuenta creada al convertir el lead " + lead.getName() + ".");
                    created.setOwner(lead.getOwner() == null ? access.user() : lead.getOwner());
                    created.setCreatedBy(access.user());
                    created.setCreatedAt(now);
                    created.setUpdatedAt(now);
                    return accountRepository.save(created);
                });
        final CrmAccount targetAccount = account;
        CrmContact contact = lead.getEmail().isBlank()
                ? null
                : contactRepository.findFirstByWorkspaceIdAndEmailIgnoreCase(access.workspace().getId(), lead.getEmail())
                .orElse(null);
        if (contact == null) {
            CrmContact created = new CrmContact();
            created.setWorkspace(access.workspace());
            created.setAccount(targetAccount);
            created.setName(lead.getName());
            created.setEmail(lead.getEmail());
            created.setPhone(lead.getPhone());
            created.setNotes(lead.getNotes());
            created.setCreatedBy(access.user());
            created.setCreatedAt(now);
            created.setUpdatedAt(now);
            contact = contactRepository.save(created);
        } else if (contact.getAccount() == null) {
            contact.setAccount(targetAccount);
            contact.setUpdatedAt(now);
            contactRepository.save(contact);
        }
        CrmOpportunity opportunity = new CrmOpportunity();
        opportunity.setWorkspace(access.workspace());
        opportunity.setAccount(targetAccount);
        opportunity.setContact(contact);
        String opportunityName = clean(conversion.opportunityName()).isBlank()
                ? accountName + " \u00b7 Oportunidad"
                : conversion.opportunityName().trim();
        opportunity.setName(truncate(opportunityName, 200));
        opportunity.setDescription(lead.getNotes());
        opportunity.setStage(CrmOpportunityStage.nuevo);
        opportunity.setAmount(conversion.amount() == null ? BigDecimal.ZERO : conversion.amount());
        opportunity.setCurrency("MXN");
        opportunity.setProbability(CrmOpportunityStage.nuevo.defaultProbability());
        opportunity.setExpectedCloseDate(conversion.expectedCloseDate());
        opportunity.setSource(lead.getSource());
        opportunity.setOwner(lead.getOwner() == null ? access.user() : lead.getOwner());
        opportunity.setCreatedBy(access.user());
        opportunity.setCreatedAt(now);
        opportunity.setUpdatedAt(now);
        opportunityRepository.save(opportunity);
        recordMovement(access, opportunity, null, CrmOpportunityStage.nuevo, now);
        lead.setStatus(CrmLeadStatus.convertido);
        lead.setConvertedAccount(targetAccount);
        lead.setConvertedContact(contact);
        lead.setConvertedOpportunity(opportunity);
        lead.setConvertedAt(now);
        lead.setUpdatedAt(now);
        leadRepository.save(lead);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto deleteLead(AuthPrincipal principal, UUID id) {
        CrmAccessService.Access access = accessService.requireManager(principal);
        CrmLead lead = requireLead(access.workspace().getId(), id);
        deleteTargetTrail(access.workspace().getId(), CrmTargetType.lead, id);
        leadRepository.delete(lead);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    // Opportunities

    @Transactional
    public CrmBootstrapDto createOpportunity(AuthPrincipal principal, CreateOpportunityRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmAccount account = requireAccount(access.workspace().getId(), request.accountId());
        CrmContact contact = request.contactId() == null ? null : requireContact(access.workspace().getId(), request.contactId());
        validateContactAccount(contact, account);
        Instant now = Instant.now();
        CrmOpportunity opportunity = new CrmOpportunity();
        opportunity.setWorkspace(access.workspace());
        opportunity.setAccount(account);
        opportunity.setContact(contact);
        opportunity.setName(request.name().trim());
        opportunity.setDescription(clean(request.description()));
        opportunity.setStage(CrmOpportunityStage.nuevo);
        opportunity.setAmount(request.amount() == null ? BigDecimal.ZERO : request.amount());
        opportunity.setCurrency(normalizeCurrency(request.currency(), "MXN"));
        opportunity.setProbability(CrmOpportunityStage.nuevo.defaultProbability());
        opportunity.setExpectedCloseDate(request.expectedCloseDate());
        opportunity.setSource(clean(request.source()));
        opportunity.setOwner(resolveOwner(access, request.ownerId(), null, access.user()));
        opportunity.setCreatedBy(access.user());
        opportunity.setCreatedAt(now);
        opportunity.setUpdatedAt(now);
        opportunityRepository.save(opportunity);
        recordMovement(access, opportunity, null, CrmOpportunityStage.nuevo, now);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateOpportunity(AuthPrincipal principal, UUID id, UpdateOpportunityRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmOpportunity opportunity = requireOpportunity(access.workspace().getId(), id);
        CrmAccount account = requireAccount(access.workspace().getId(), request.accountId());
        CrmContact contact = request.contactId() == null ? null : requireContact(access.workspace().getId(), request.contactId());
        validateContactAccount(contact, account);
        CrmOpportunityStage previousStage = opportunity.getStage();
        CrmOpportunityStage nextStage = request.stage();
        Instant now = Instant.now();
        opportunity.setAccount(account);
        opportunity.setContact(contact);
        opportunity.setName(request.name().trim());
        opportunity.setDescription(clean(request.description()));
        opportunity.setAmount(request.amount());
        opportunity.setCurrency(normalizeCurrency(request.currency(), opportunity.getCurrency()));
        opportunity.setExpectedCloseDate(request.expectedCloseDate());
        opportunity.setSource(clean(request.source()));
        if (request.ownerId() != null) {
            opportunity.setOwner(accessService.requireWorkspaceUser(access, request.ownerId()));
        }
        opportunity.setStage(nextStage);
        if (nextStage == CrmOpportunityStage.ganada) {
            opportunity.setProbability(100);
            if (previousStage != CrmOpportunityStage.ganada) {
                opportunity.setWonAt(now);
            }
            opportunity.setLostAt(null);
            opportunity.setLostReason("");
        } else if (nextStage == CrmOpportunityStage.perdida) {
            opportunity.setProbability(0);
            if (previousStage != CrmOpportunityStage.perdida) {
                opportunity.setLostAt(now);
            }
            opportunity.setWonAt(null);
            opportunity.setLostReason(clean(request.lostReason()));
        } else {
            opportunity.setWonAt(null);
            opportunity.setLostAt(null);
            opportunity.setLostReason("");
            if (request.probability() != null) {
                opportunity.setProbability(request.probability());
            } else if (previousStage != nextStage) {
                opportunity.setProbability(nextStage.defaultProbability());
            }
        }
        opportunity.setUpdatedAt(now);
        if (previousStage != nextStage) {
            recordMovement(access, opportunity, previousStage, nextStage, now);
        }
        if (nextStage == CrmOpportunityStage.ganada && opportunity.getProject() == null) {
            createProjectForWon(principal, access, opportunity);
        }
        opportunityRepository.save(opportunity);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto deleteOpportunity(AuthPrincipal principal, UUID id) {
        CrmAccessService.Access access = accessService.requireManager(principal);
        CrmOpportunity opportunity = requireOpportunity(access.workspace().getId(), id);
        if (opportunity.getProject() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "La oportunidad ya gener\u00f3 un proyecto; arch\u00edvalo desde Proyectos.");
        }
        movementRepository.deleteAll(movementRepository.findAllByOpportunityId(opportunity.getId()));
        deleteTargetTrail(access.workspace().getId(), CrmTargetType.oportunidad, id);
        opportunityRepository.delete(opportunity);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    // Activities

    @Transactional
    public CrmBootstrapDto createActivity(AuthPrincipal principal, ActivityRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        requireTarget(access.workspace().getId(), request.targetType(), request.targetId());
        Instant now = Instant.now();
        CrmActivity activity = new CrmActivity();
        activity.setWorkspace(access.workspace());
        activity.setType(request.type());
        activity.setSubject(request.subject().trim());
        activity.setDescription(clean(request.description()));
        activity.setTargetType(request.targetType());
        activity.setTargetId(request.targetId());
        activity.setOwner(resolveOwner(access, request.ownerId(), null, access.user()));
        activity.setOccurredAt(request.occurredAt() == null ? now : request.occurredAt());
        if (request.type() == CrmActivityType.seguimiento && request.dueAt() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Indica la fecha de seguimiento.");
        }
        activity.setDueAt(request.dueAt());
        activity.setCompleted(request.completed() == null
                ? request.type() != CrmActivityType.seguimiento
                : request.completed());
        activity.setCreatedBy(access.user());
        activity.setCreatedAt(now);
        activity.setUpdatedAt(now);
        activityRepository.save(activity);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateActivity(AuthPrincipal principal, UUID id, ActivityRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmActivity activity = requireActivity(access.workspace().getId(), id);
        requireTarget(access.workspace().getId(), request.targetType(), request.targetId());
        activity.setType(request.type());
        activity.setSubject(request.subject().trim());
        activity.setDescription(clean(request.description()));
        activity.setTargetType(request.targetType());
        activity.setTargetId(request.targetId());
        if (request.ownerId() != null) {
            activity.setOwner(accessService.requireWorkspaceUser(access, request.ownerId()));
        }
        if (request.occurredAt() != null) {
            activity.setOccurredAt(request.occurredAt());
        }
        if (request.type() == CrmActivityType.seguimiento && request.dueAt() == null && activity.getDueAt() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Indica la fecha de seguimiento.");
        }
        activity.setDueAt(request.dueAt());
        if (request.completed() != null) {
            activity.setCompleted(request.completed());
        }
        activity.setUpdatedAt(Instant.now());
        activityRepository.save(activity);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto deleteActivity(AuthPrincipal principal, UUID id) {
        CrmAccessService.Access access = accessService.requireHumanWriter(principal);
        CrmActivity activity = requireActivity(access.workspace().getId(), id);
        activityRepository.delete(activity);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    // Notes

    @Transactional
    public CrmBootstrapDto createNote(AuthPrincipal principal, NoteRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        requireTarget(access.workspace().getId(), request.targetType(), request.targetId());
        Instant now = Instant.now();
        CrmNote note = new CrmNote();
        note.setWorkspace(access.workspace());
        note.setTargetType(request.targetType());
        note.setTargetId(request.targetId());
        note.setBody(request.body().trim());
        note.setAuthor(access.user());
        note.setCreatedAt(now);
        note.setUpdatedAt(now);
        noteRepository.save(note);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto updateNote(AuthPrincipal principal, UUID id, NoteUpdateRequest request) {
        CrmAccessService.Access access = accessService.requireWriter(principal);
        CrmNote note = requireNote(access.workspace().getId(), id);
        requireNoteEditor(access, note);
        note.setBody(request.body().trim());
        note.setUpdatedAt(Instant.now());
        noteRepository.save(note);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    @Transactional
    public CrmBootstrapDto deleteNote(AuthPrincipal principal, UUID id) {
        CrmAccessService.Access access = accessService.requireHumanWriter(principal);
        CrmNote note = requireNote(access.workspace().getId(), id);
        requireNoteEditor(access, note);
        noteRepository.delete(note);
        eventsService.publish(principal.workspaceId());
        return buildSnapshot(access);
    }

    // Snapshot and helpers

    private CrmBootstrapDto buildSnapshot(CrmAccessService.Access access) {
        UUID workspaceId = access.workspace().getId();
        List<CrmMemberDto> members = memberRepository.findAllByWorkspaceId(workspaceId).stream()
                .sorted(Comparator.comparing((WorkspaceMember member) -> member.getUser().getName(), String.CASE_INSENSITIVE_ORDER))
                .map(member -> new CrmMemberDto(
                        member.getUser().getId(),
                        member.getUser().getName(),
                        member.getUser().getEmail(),
                        CrmAccessService.effectiveRole(member).name(),
                        member.getRole() == MemberRole.owner
                ))
                .toList();
        if (!access.workspace().isCrmEnabled()) {
            return new CrmBootstrapDto(false, access.role().name(), members,
                    List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of());
        }
        List<CrmAccountDto> accounts = accountRepository.findAllByWorkspaceIdOrderByNameAsc(workspaceId).stream()
                .map(account -> new CrmAccountDto(
                        account.getId(),
                        account.getName(),
                        account.getWebsite(),
                        account.getIndustry(),
                        account.getPhone(),
                        account.getDescription(),
                        account.getOwner() == null ? null : account.getOwner().getId(),
                        account.getCreatedBy() == null ? null : account.getCreatedBy().getId(),
                        account.getCreatedAt(),
                        account.getUpdatedAt()
                ))
                .toList();
        List<CrmContactDto> contacts = contactRepository.findAllByWorkspaceIdOrderByNameAsc(workspaceId).stream()
                .map(contact -> new CrmContactDto(
                        contact.getId(),
                        contact.getAccount() == null ? null : contact.getAccount().getId(),
                        contact.getName(),
                        contact.getEmail(),
                        contact.getPhone(),
                        contact.getJobTitle(),
                        contact.getNotes(),
                        contact.getCreatedBy() == null ? null : contact.getCreatedBy().getId(),
                        contact.getCreatedAt(),
                        contact.getUpdatedAt()
                ))
                .toList();
        List<CrmLeadDto> leads = leadRepository.findAllByWorkspaceIdOrderByUpdatedAtDesc(workspaceId).stream()
                .map(lead -> new CrmLeadDto(
                        lead.getId(),
                        lead.getName(),
                        lead.getCompany(),
                        lead.getEmail(),
                        lead.getPhone(),
                        lead.getSource(),
                        lead.getStatus().name(),
                        lead.getOwner() == null ? null : lead.getOwner().getId(),
                        lead.getNotes(),
                        lead.getConvertedAccount() == null ? null : lead.getConvertedAccount().getId(),
                        lead.getConvertedContact() == null ? null : lead.getConvertedContact().getId(),
                        lead.getConvertedOpportunity() == null ? null : lead.getConvertedOpportunity().getId(),
                        lead.getConvertedAt(),
                        lead.getCreatedBy() == null ? null : lead.getCreatedBy().getId(),
                        lead.getCreatedAt(),
                        lead.getUpdatedAt()
                ))
                .toList();
        List<CrmOpportunityDto> opportunities = opportunityRepository.findAllByWorkspaceIdOrderByUpdatedAtDesc(workspaceId).stream()
                .map(opportunity -> new CrmOpportunityDto(
                        opportunity.getId(),
                        opportunity.getAccount().getId(),
                        opportunity.getContact() == null ? null : opportunity.getContact().getId(),
                        opportunity.getName(),
                        opportunity.getDescription(),
                        opportunity.getStage().name(),
                        opportunity.getAmount(),
                        opportunity.getCurrency(),
                        opportunity.getProbability(),
                        opportunity.getExpectedCloseDate(),
                        opportunity.getSource(),
                        opportunity.getOwner() == null ? null : opportunity.getOwner().getId(),
                        opportunity.getLostReason(),
                        opportunity.getWonAt(),
                        opportunity.getLostAt(),
                        opportunity.getProject() == null ? null : opportunity.getProject().getId(),
                        opportunity.getCreatedBy() == null ? null : opportunity.getCreatedBy().getId(),
                        opportunity.getCreatedAt(),
                        opportunity.getUpdatedAt()
                ))
                .toList();
        List<CrmActivityDto> activities = activityRepository.findAllByWorkspaceIdOrderByOccurredAtDesc(workspaceId).stream()
                .map(activity -> new CrmActivityDto(
                        activity.getId(),
                        activity.getType().name(),
                        activity.getSubject(),
                        activity.getDescription(),
                        activity.getTargetType().name(),
                        activity.getTargetId(),
                        activity.getOwner() == null ? null : activity.getOwner().getId(),
                        activity.getOccurredAt(),
                        activity.getDueAt(),
                        activity.isCompleted(),
                        activity.getCreatedBy() == null ? null : activity.getCreatedBy().getId(),
                        activity.getCreatedAt(),
                        activity.getUpdatedAt()
                ))
                .toList();
        List<CrmNoteDto> notes = noteRepository.findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId).stream()
                .map(note -> new CrmNoteDto(
                        note.getId(),
                        note.getTargetType().name(),
                        note.getTargetId(),
                        note.getBody(),
                        note.getAuthor() == null ? null : note.getAuthor().getId(),
                        note.getCreatedAt(),
                        note.getUpdatedAt()
                ))
                .toList();
        List<CrmOpportunityMovementDto> movements = movementRepository.findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId).stream()
                .map(movement -> new CrmOpportunityMovementDto(
                        movement.getId(),
                        movement.getOpportunity().getId(),
                        movement.getFromStage() == null ? null : movement.getFromStage().name(),
                        movement.getToStage().name(),
                        movement.getActor() == null ? null : movement.getActor().getId(),
                        movement.getCreatedAt()
                ))
                .toList();
        return new CrmBootstrapDto(true, access.role().name(), members, accounts, contacts, leads,
                opportunities, activities, notes, movements);
    }

    private User resolveOwner(CrmAccessService.Access access, UUID ownerId, User existing, User fallback) {
        if (ownerId != null) {
            return accessService.requireWorkspaceUser(access, ownerId);
        }
        return existing != null ? existing : fallback;
    }

    private void requireNoteEditor(CrmAccessService.Access access, CrmNote note) {
        if (note.getAuthor() != null
                && note.getAuthor().getId().equals(access.user().getId())) {
            return;
        }
        if (access.role() == CrmRole.responsable) {
            return;
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "Solo el autor o un responsable puede editar esta nota.");
    }

    private void validateContactAccount(CrmContact contact, CrmAccount account) {
        if (contact != null && contact.getAccount() != null && !contact.getAccount().getId().equals(account.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El contacto no pertenece a la cuenta seleccionada.");
        }
    }

    private String normalizeCurrency(String currency, String fallback) {
        String value = clean(currency).toUpperCase(Locale.ROOT);
        if (value.isEmpty()) {
            value = fallback == null ? "MXN" : fallback.toUpperCase(Locale.ROOT);
        }
        if (!value.matches("[A-Z]{3}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "La moneda debe tener tres letras.");
        }
        return value;
    }

    private String uniqueProjectKey(UUID workspaceId, String accountName) {
        String normalized = Normalizer.normalize(accountName == null ? "" : accountName, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toUpperCase(Locale.ROOT)
                .replaceAll("[^A-Z0-9]", "");
        String base = normalized.length() >= 2 ? normalized.substring(0, Math.min(5, normalized.length())) : "CRM";
        if (!Character.isLetter(base.charAt(0))) {
            base = "C" + base;
        }
        base = base.substring(0, Math.min(8, base.length()));
        String candidate = base;
        int suffix = 2;
        while (projectRepository.findByWorkspaceIdAndKeyIgnoreCase(workspaceId, candidate).isPresent()) {
            String number = String.valueOf(suffix++);
            candidate = base.substring(0, Math.min(base.length(), 8 - number.length())) + number;
        }
        return candidate;
    }

    private void createProjectForWon(AuthPrincipal principal, CrmAccessService.Access access, CrmOpportunity opportunity) {
        if (opportunity.getProject() != null) {
            return;
        }
        String key = uniqueProjectKey(access.workspace().getId(), opportunity.getAccount().getName());
        String name = truncate(opportunity.getName(), 120);
        String description = truncate(
                "Proyecto creado desde la oportunidad ganada \u00ab" + opportunity.getName()
                        + "\u00bb de la cuenta " + opportunity.getAccount().getName() + ".",
                500
        );
        UUID leadId = opportunity.getOwner() == null ? access.user().getId() : opportunity.getOwner().getId();
        BootstrapDto result = projectService.create(principal, new ProjectDtos.CreateProjectRequest(
                key, name, description, leadId, BoardType.scrum, false
        ));
        UUID projectId = result.projects().stream()
                .filter(project -> project.key().equalsIgnoreCase(key))
                .map(project -> project.id())
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo crear el proyecto de la oportunidad."));
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo recuperar el proyecto creado."));
        opportunity.setProject(project);
    }

    private void recordMovement(
            CrmAccessService.Access access,
            CrmOpportunity opportunity,
            CrmOpportunityStage from,
            CrmOpportunityStage to,
            Instant now
    ) {
        CrmOpportunityMovement movement = new CrmOpportunityMovement();
        movement.setWorkspace(access.workspace());
        movement.setOpportunity(opportunity);
        movement.setFromStage(from);
        movement.setToStage(to);
        movement.setActor(access.user());
        movement.setCreatedAt(now);
        movementRepository.save(movement);
    }

    private void requireTarget(UUID workspaceId, CrmTargetType type, UUID id) {
        switch (type) {
            case cuenta -> requireAccount(workspaceId, id);
            case contacto -> requireContact(workspaceId, id);
            case lead -> requireLead(workspaceId, id);
            case oportunidad -> requireOpportunity(workspaceId, id);
        }
    }

    private void deleteTargetTrail(UUID workspaceId, CrmTargetType type, UUID id) {
        activityRepository.deleteAll(activityRepository.findAllByWorkspaceIdAndTargetTypeAndTargetId(workspaceId, type, id));
        noteRepository.deleteAll(noteRepository.findAllByWorkspaceIdAndTargetTypeAndTargetId(workspaceId, type, id));
    }

    private CrmAccount requireAccount(UUID workspaceId, UUID id) {
        return accountRepository.findByIdAndWorkspaceId(id, workspaceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La cuenta no existe."));
    }

    private CrmContact requireContact(UUID workspaceId, UUID id) {
        return contactRepository.findByIdAndWorkspaceId(id, workspaceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El contacto no existe."));
    }

    private CrmLead requireLead(UUID workspaceId, UUID id) {
        return leadRepository.findByIdAndWorkspaceId(id, workspaceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El lead no existe."));
    }

    private CrmOpportunity requireOpportunity(UUID workspaceId, UUID id) {
        return opportunityRepository.findByIdAndWorkspaceId(id, workspaceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La oportunidad no existe."));
    }

    private CrmActivity requireActivity(UUID workspaceId, UUID id) {
        return activityRepository.findByIdAndWorkspaceId(id, workspaceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La actividad no existe."));
    }

    private CrmNote requireNote(UUID workspaceId, UUID id) {
        return noteRepository.findByIdAndWorkspaceId(id, workspaceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La nota no existe."));
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private String truncate(String value, int max) {
        return value == null ? "" : value.length() <= max ? value : value.substring(0, max);
    }
}

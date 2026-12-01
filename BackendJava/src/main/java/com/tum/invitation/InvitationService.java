package com.tum.invitation;

import com.tum.auth.AuthDtos;
import com.tum.auth.AuthPrincipal;
import com.tum.auth.AuthService;
import com.tum.common.ApiException;
import com.tum.common.SecureTokens;
import com.tum.notification.EmailService;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectMember;
import com.tum.project.ProjectMemberRepository;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectRole;
import com.tum.snapshot.Dtos.AuthResponse;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.MemberRole;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class InvitationService {

    private final WorkspaceInvitationRepository invitationRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccess;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;
    private final EmailService emailService;
    private final String frontendUrl;

    public InvitationService(
            WorkspaceInvitationRepository invitationRepository,
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            UserRepository userRepository,
            ProjectAccessService projectAccess,
            PasswordEncoder passwordEncoder,
            AuthService authService,
            EmailService emailService,
            @Value("${app.frontend-url:http://127.0.0.1:5180}") String frontendUrl
    ) {
        this.invitationRepository = invitationRepository;
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.userRepository = userRepository;
        this.projectAccess = projectAccess;
        this.passwordEncoder = passwordEncoder;
        this.authService = authService;
        this.emailService = emailService;
        this.frontendUrl = frontendUrl;
    }

    @Transactional
    public CreatedInvitation create(
            AuthPrincipal principal,
            UUID projectId,
            String email,
            ProjectRole role
    ) {
        Project project = projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireManager(projectId, principal.userId());

        String normalized = email.trim().toLowerCase(Locale.ROOT);
        if (normalized.isBlank() || !normalized.contains("@")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Escribe un correo válido.");
        }
        if (invitationRepository.existsByProjectIdAndEmailIgnoreCaseAndAcceptedAtIsNull(projectId, normalized)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya hay una invitación pendiente para ese correo.");
        }

        String rawToken = SecureTokens.random();
        WorkspaceInvitation invitation = new WorkspaceInvitation();
        invitation.setWorkspace(project.getWorkspace());
        invitation.setProject(project);
        invitation.setEmail(normalized);
        invitation.setRole(role == null ? ProjectRole.member : role);
        invitation.setTokenHash(SecureTokens.hash(rawToken));
        invitation.setInvitedBy(userRepository.findById(principal.userId()).orElse(null));
        invitation.setCreatedAt(Instant.now());
        invitation.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));
        invitationRepository.save(invitation);

        String link = frontendUrl + "/#/invite/" + rawToken;
        emailService.send(
                normalized,
                "Invitación a " + project.getName() + " en Tum",
                "Abre este enlace para unirte: " + link
        );
        return new CreatedInvitation(normalized, link, invitation.getExpiresAt());
    }

    @Transactional(readOnly = true)
    public InvitationPreview preview(String token) {
        WorkspaceInvitation invitation = valid(token);
        return new InvitationPreview(
                invitation.getEmail(),
                invitation.getProject().getName(),
                invitation.getProject().getKey(),
                invitation.getWorkspace().getName()
        );
    }

    @Transactional(readOnly = true)
    public List<PendingInvitation> pending(AuthPrincipal principal, UUID projectId) {
        projectAccess.requireManager(projectId, principal.userId());
        return invitationRepository.findAllByProjectIdAndAcceptedAtIsNullOrderByCreatedAtDesc(projectId)
                .stream()
                .map(invitation -> new PendingInvitation(
                        invitation.getId(),
                        invitation.getEmail(),
                        invitation.getRole(),
                        invitation.getExpiresAt(),
                        invitation.getCreatedAt(),
                        invitation.getExpiresAt().isBefore(Instant.now()),
                        invitation.getInvitedBy() == null ? null : invitation.getInvitedBy().getName()
                ))
                .toList();
    }

    @Transactional
    public void revoke(AuthPrincipal principal, UUID invitationId) {
        WorkspaceInvitation invitation = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La invitación no existe."));
        if (!invitation.getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "La invitación no existe.");
        }
        projectAccess.requireManager(invitation.getProject().getId(), principal.userId());
        invitationRepository.delete(invitation);
    }

    @Transactional
    public AuthResponse accept(String token, String name, String password) {
        WorkspaceInvitation invitation = valid(token);
        String email = invitation.getEmail();
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) {
            if (name == null || name.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Escribe tu nombre.");
            }
            if (password == null || password.length() < 10) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "La contraseña debe tener al menos 10 caracteres.");
            }
            com.tum.auth.PasswordPolicy.validate(password);
            user = new User();
            user.setName(name.trim());
            user.setEmail(email);
            user.setPasswordHash(passwordEncoder.encode(password));
            user.setJobRole("Equipo");
            user.setTone("clay");
            user.setCreatedAt(Instant.now());
            userRepository.save(user);
        } else if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "La contraseña no es correcta.");
        }

        if (!workspaceMemberRepository.existsByWorkspaceIdAndUserId(
                invitation.getWorkspace().getId(),
                user.getId()
        )) {
            WorkspaceMember member = new WorkspaceMember();
            member.setWorkspace(invitation.getWorkspace());
            member.setUser(user);
            member.setRole(MemberRole.member);
            member.setJoinedAt(Instant.now());
            workspaceMemberRepository.save(member);
        }

        if (!projectMemberRepository.existsByProjectIdAndUserId(invitation.getProject().getId(), user.getId())) {
            ProjectMember member = new ProjectMember();
            member.setProject(invitation.getProject());
            member.setUser(user);
            member.setRole(invitation.getRole());
            member.setCreatedAt(Instant.now());
            projectMemberRepository.save(member);
        }

        invitation.setAcceptedAt(Instant.now());
        return authService.login(new AuthDtos.LoginRequest(email, password));
    }

    private WorkspaceInvitation valid(String token) {
        WorkspaceInvitation invitation = invitationRepository.findByTokenHash(SecureTokens.hash(token))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La invitación no existe."));
        if (invitation.getAcceptedAt() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "La invitación ya fue utilizada.");
        }
        if (invitation.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.GONE, "La invitación expiró.");
        }
        return invitation;
    }

    public record CreatedInvitation(String email, String link, Instant expiresAt) {
    }

    public record PendingInvitation(
            UUID id,
            String email,
            ProjectRole role,
            Instant expiresAt,
            Instant createdAt,
            boolean expired,
            String invitedByName
    ) {
    }

    public record InvitationPreview(String email, String projectName, String projectKey, String workspaceName) {
    }
}

package com.tum.auth;

import com.tum.common.ApiException;
import com.tum.snapshot.Dtos.AuthResponse;
import com.tum.project.Project;
import com.tum.project.ProjectMember;
import com.tum.project.ProjectMemberRepository;
import com.tum.project.ProjectRepository;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.MemberRole;
import com.tum.workspace.Workspace;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {

    private static final String DEFAULT_WORKSPACE = "estudio-norte";
    private static final String[] TONES = {"clay", "steel", "moss", "ochre", "plum", "sand"};

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final SnapshotService snapshotService;
    private final MfaService mfaService;
    private final LoginAttemptService loginAttemptService;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final boolean registrationOpen;

    public AuthService(
            UserRepository userRepository,
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            RefreshTokenService refreshTokenService,
            SnapshotService snapshotService,
            MfaService mfaService,
            LoginAttemptService loginAttemptService,
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            @org.springframework.beans.factory.annotation.Value("${app.registration-open:true}") boolean registrationOpen
    ) {
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.snapshotService = snapshotService;
        this.mfaService = mfaService;
        this.loginAttemptService = loginAttemptService;
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.registrationOpen = registrationOpen;
    }

    @Transactional
    public AuthResponse register(AuthDtos.RegisterRequest request) {
        if (!registrationOpen) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "El registro está cerrado. Pide una invitación al equipo."
            );
        }
        PasswordPolicy.validate(request.password());
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe una cuenta con ese correo.");
        }

        Workspace workspace = workspaceRepository.findBySlug(DEFAULT_WORKSPACE)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "El espacio de trabajo todavía no está inicializado."
                ));

        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setJobRole("Equipo");
        user.setTone(TONES[Math.floorMod(email.hashCode(), TONES.length)]);
        user.setCreatedAt(Instant.now());
        userRepository.save(user);

        WorkspaceMember member = new WorkspaceMember();
        member.setWorkspace(workspace);
        member.setUser(user);
        member.setRole(MemberRole.member);
        member.setJoinedAt(Instant.now());
        workspaceMemberRepository.save(member);

        AuthPrincipal principal = new AuthPrincipal(user.getId(), workspace.getId(), email, user.getName());
        String token = jwtService.issue(user.getId(), workspace.getId(), email, user.getSessionVersion());
        String refreshToken = refreshTokenService.issue(user);
        BootstrapDto data = snapshotService.bootstrap(principal);
        return new AuthResponse(token, refreshToken, data);
    }

    @Transactional
    public AuthResponse login(AuthDtos.LoginRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Correo o contraseña incorrectos."));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Correo o contraseña incorrectos.");
        }

        WorkspaceMember membership = workspaceMemberRepository.findFirstByUserId(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Tu cuenta no pertenece a un espacio de trabajo."));

        UUID workspaceId = membership.getWorkspace().getId();
        if (user.isMfaEnabled()) {
            String challenge = jwtService.issueMfaChallenge(
                    user.getId(), workspaceId, user.getEmail(), user.getSessionVersion());
            return new AuthResponse(null, null, null, true, challenge);
        }
        String token = jwtService.issue(user.getId(), workspaceId, user.getEmail(), user.getSessionVersion());
        String refreshToken = refreshTokenService.issue(user);
        BootstrapDto data = snapshotService.bootstrap(
                new AuthPrincipal(user.getId(), workspaceId, user.getEmail(), user.getName())
        );
        return new AuthResponse(token, refreshToken, data);
    }

    @Transactional
    public AuthResponse switchWorkspace(AuthPrincipal principal, UUID workspaceId) {
        workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "No perteneces a ese espacio de trabajo."));
        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        String token = jwtService.issue(user.getId(), workspaceId, user.getEmail(), user.getSessionVersion());
        AuthPrincipal next = new AuthPrincipal(user.getId(), workspaceId, user.getEmail(), user.getName());
        return new AuthResponse(token, refreshTokenService.issue(user), snapshotService.bootstrap(next));
    }

    @Transactional
    public AuthResponse createWorkspace(AuthPrincipal principal, String name) {
        if (name == null || name.trim().length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Escribe un nombre para el espacio.");
        }
        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        String clean = name.trim();
        String base = clean.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        if (base.isBlank()) base = "espacio";
        String slug = base;
        int suffix = 1;
        while (workspaceRepository.findBySlug(slug).isPresent()) {
            slug = base + "-" + (++suffix);
        }
        Workspace workspace = new Workspace();
        workspace.setName(clean);
        workspace.setSlug(slug);
        workspace.setCreatedAt(Instant.now());
        workspaceRepository.save(workspace);

        WorkspaceMember membership = new WorkspaceMember();
        membership.setWorkspace(workspace);
        membership.setUser(user);
        membership.setRole(MemberRole.owner);
        membership.setJoinedAt(Instant.now());
        workspaceMemberRepository.save(membership);

        String token = jwtService.issue(user.getId(), workspace.getId(), user.getEmail(), user.getSessionVersion());
        AuthPrincipal next = new AuthPrincipal(user.getId(), workspace.getId(), user.getEmail(), user.getName());
        return new AuthResponse(token, refreshTokenService.issue(user), snapshotService.bootstrap(next));
    }

    @Transactional
    public BootstrapDto renameWorkspace(AuthPrincipal principal, UUID workspaceId, String name) {
        if (name == null || name.trim().length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Escribe un nombre para el espacio.");
        }
        WorkspaceMember membership = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "No perteneces a ese espacio."));
        if (membership.getRole() != MemberRole.owner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo el propietario puede cambiar el nombre.");
        }
        Workspace workspace = membership.getWorkspace();
        workspace.setName(name.trim());
        workspaceRepository.save(workspace);
        return snapshotService.bootstrap(principal);
    }

    @Transactional
    public AuthResponse deleteWorkspace(AuthPrincipal principal, UUID workspaceId) {
        WorkspaceMember membership = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "No perteneces a ese espacio."));
        if (membership.getRole() != MemberRole.owner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo el propietario puede eliminar el espacio.");
        }
        if (!projectRepository.findAllByWorkspaceIdOrderByNameAsc(workspaceId).isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Elimina primero los proyectos del espacio.");
        }
        WorkspaceMember fallback = workspaceMemberRepository.findAllByUserId(principal.userId()).stream()
                .filter(item -> !item.getWorkspace().getId().equals(workspaceId))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "No puedes eliminar tu único espacio."));
        workspaceRepository.delete(membership.getWorkspace());
        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        String token = jwtService.issue(user.getId(), fallback.getWorkspace().getId(), user.getEmail(), user.getSessionVersion());
        AuthPrincipal next = new AuthPrincipal(user.getId(), fallback.getWorkspace().getId(), user.getEmail(), user.getName());
        return new AuthResponse(token, refreshTokenService.issue(user), snapshotService.bootstrap(next));
    }

    @Transactional
    public BootstrapDto removeWorkspaceMember(AuthPrincipal principal, UUID workspaceId, UUID userId) {
        WorkspaceMember membership = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "No perteneces a ese espacio."));
        if (membership.getRole() != MemberRole.owner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo el propietario puede eliminar personas.");
        }
        if (userId.equals(principal.userId())) {
            throw new ApiException(HttpStatus.CONFLICT, "No puedes eliminarte a ti mismo del espacio.");
        }
        WorkspaceMember target = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Esa persona no pertenece al espacio."));
        if (target.getRole() == MemberRole.owner) {
            throw new ApiException(HttpStatus.CONFLICT, "No se puede eliminar al propietario del espacio.");
        }
        for (Project project : projectRepository.findAllByWorkspaceIdOrderByNameAsc(workspaceId)) {
            projectMemberRepository.findByProjectIdAndUserId(project.getId(), userId)
                    .ifPresent(projectMemberRepository::delete);
        }
        workspaceMemberRepository.delete(target);
        return snapshotService.bootstrap(principal);
    }

    @Transactional
    public BootstrapDto setSupportAgent(AuthPrincipal principal, UUID workspaceId, UUID userId, boolean enabled) {
        WorkspaceMember owner = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "No perteneces a ese espacio."));
        if (owner.getRole() != MemberRole.owner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo el propietario puede asignar agentes.");
        }
        WorkspaceMember member = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La persona no pertenece al espacio."));
        member.setSupportAgent(enabled);
        workspaceMemberRepository.save(member);
        return snapshotService.bootstrap(principal);
    }

    @Transactional
    public AuthResponse refresh(String rawRefreshToken) {
        RefreshTokenService.Rotated rotated = refreshTokenService.rotate(rawRefreshToken);
        User user = rotated.user();
        WorkspaceMember membership = workspaceMemberRepository.findFirstByUserId(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Tu cuenta no pertenece a un espacio de trabajo."));

        UUID workspaceId = membership.getWorkspace().getId();
        String token = jwtService.issue(user.getId(), workspaceId, user.getEmail(), user.getSessionVersion());
        AuthPrincipal principal = new AuthPrincipal(user.getId(), workspaceId, user.getEmail(), user.getName());
        BootstrapDto data = snapshotService.bootstrap(principal);
        return new AuthResponse(token, rotated.token(), data);
    }

    @Transactional
    public AuthResponse mfaLogin(String mfaToken, String code, String ip) {
        Claims claims;
        try {
            claims = jwtService.parse(mfaToken);
        } catch (JwtException | IllegalArgumentException error) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "El desafío MFA expiró. Vuelve a entrar.");
        }
        if (!"mfa".equals(claims.get("purpose", String.class))) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "El desafío MFA no es válido.");
        }
        UUID userId = UUID.fromString(claims.getSubject());
        UUID workspaceId = UUID.fromString(claims.get("workspaceId", String.class));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        Integer version = claims.get("ver", Integer.class);
        if (version != null && version != user.getSessionVersion()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "La sesión cambió. Vuelve a entrar.");
        }
        if (!workspaceMemberRepository.existsByWorkspaceIdAndUserId(workspaceId, userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tu cuenta no pertenece a ese espacio.");
        }
        loginAttemptService.check(user.getEmail(), ip);
        if (!mfaService.verify(user, code)) {
            loginAttemptService.failure(user.getEmail(), ip);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Código MFA incorrecto.");
        }
        loginAttemptService.success(user.getEmail(), ip);
        String token = jwtService.issue(user.getId(), workspaceId, user.getEmail(), user.getSessionVersion());
        String refreshToken = refreshTokenService.issue(user);
        BootstrapDto data = snapshotService.bootstrap(
                new AuthPrincipal(user.getId(), workspaceId, user.getEmail(), user.getName())
        );
        return new AuthResponse(token, refreshToken, data);
    }

    @Transactional
    public void logout(AuthPrincipal principal) {
        if (principal == null) return;
        User user = userRepository.findById(principal.userId()).orElse(null);
        if (user == null) return;
        user.setSessionVersion(user.getSessionVersion() + 1);
        refreshTokenService.revokeAll(user);
    }

    @Transactional
    public void changePassword(AuthPrincipal principal, String currentPassword, String newPassword) {
        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "La contraseña actual no es correcta.");
        }
        PasswordPolicy.validate(newPassword);
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setSessionVersion(user.getSessionVersion() + 1);
        refreshTokenService.revokeAll(user);
    }
}

package com.tum.crm;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.CrmRole;
import com.tum.workspace.MemberRole;
import com.tum.workspace.Workspace;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class CrmAccessService {
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final UserRepository userRepository;

    public CrmAccessService(
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository memberRepository,
            UserRepository userRepository
    ) {
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
    }

    public record Access(Workspace workspace, WorkspaceMember member, User user, CrmRole role, boolean service) {
        public boolean owner() {
            return !service && member.getRole() == MemberRole.owner;
        }

        public boolean canWrite() {
            return role == CrmRole.responsable || role == CrmRole.vendedor;
        }
    }

    @Transactional(readOnly = true)
    public Access load(AuthPrincipal principal) {
        Workspace workspace = workspaceRepository.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "El espacio de trabajo no existe."));
        WorkspaceMember member = memberRepository.findByWorkspaceIdAndUserId(workspace.getId(), principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "No perteneces a este espacio de trabajo."));
        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu sesi\u00f3n ya no es v\u00e1lida."));
        if (principal.isService()) {
            CrmRole scoped = principal.hasScope(CrmServiceTokenService.SCOPE_WRITE)
                    ? CrmRole.vendedor
                    : principal.hasScope(CrmServiceTokenService.SCOPE_READ) ? CrmRole.lector : CrmRole.ninguno;
            return new Access(workspace, member, user, scoped, true);
        }
        return new Access(workspace, member, user, effectiveRole(member), false);
    }

    public static CrmRole effectiveRole(WorkspaceMember member) {
        if (member.getRole() == MemberRole.owner) {
            return CrmRole.responsable;
        }
        return member.getCrmRole() == null ? CrmRole.ninguno : member.getCrmRole();
    }

    @Transactional(readOnly = true)
    public Access requireOwner(AuthPrincipal principal) {
        Access access = load(principal);
        if (access.service()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Los tokens de servicio no pueden administrar el CRM.");
        }
        if (!access.owner()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo el propietario del espacio puede configurar el CRM.");
        }
        return access;
    }

    @Transactional(readOnly = true)
    public Access requireManager(AuthPrincipal principal) {
        Access access = load(principal);
        if (access.role() != CrmRole.responsable) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Necesitas ser responsable del CRM para realizar esta acci\u00f3n.");
        }
        return access;
    }

    @Transactional(readOnly = true)
    public Access requireReader(AuthPrincipal principal) {
        Access access = load(principal);
        if (!access.workspace().isCrmEnabled()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "El CRM no est\u00e1 activo en este espacio de trabajo.");
        }
        if (access.role() == CrmRole.ninguno) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No tienes acceso al CRM de este espacio.");
        }
        return access;
    }

    @Transactional(readOnly = true)
    public Access requireWriter(AuthPrincipal principal) {
        Access access = requireReader(principal);
        if (!access.canWrite()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tu rol CRM es de solo lectura.");
        }
        return access;
    }

    @Transactional(readOnly = true)
    public Access requireHumanWriter(AuthPrincipal principal) {
        if (principal.isService()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Los tokens de servicio no pueden borrar registros del CRM.");
        }
        return requireWriter(principal);
    }

    @Transactional(readOnly = true)
    public User requireWorkspaceUser(Access access, UUID userId) {
        WorkspaceMember member = memberRepository.findByWorkspaceIdAndUserId(access.workspace().getId(), userId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La persona no pertenece a este espacio."));
        return member.getUser();
    }
}

package com.tum.project;

import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class ProjectAccessService {

    private final ProjectMemberRepository projectMemberRepository;
    private final ProjectRepository projectRepository;

    public ProjectAccessService(
            ProjectMemberRepository projectMemberRepository,
            ProjectRepository projectRepository
    ) {
        this.projectMemberRepository = projectMemberRepository;
        this.projectRepository = projectRepository;
    }

    public ProjectRole role(UUID projectId, UUID userId) {
        return projectMemberRepository.findByProjectIdAndUserId(projectId, userId)
                .map(ProjectMember::getRole)
                .orElse(null);
    }

    public boolean isMember(UUID projectId, UUID userId) {
        return projectMemberRepository.existsByProjectIdAndUserId(projectId, userId);
    }

    public void requireEditor(UUID projectId, UUID userId) {
        ProjectRole role = role(projectId, userId);
        if (role != ProjectRole.manager && role != ProjectRole.member) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No tienes permiso de edición en este proyecto.");
        }
    }

    public void requireCommenter(UUID projectId, UUID userId) {
        ProjectRole role = role(projectId, userId);
        if (role != ProjectRole.manager && role != ProjectRole.member && role != ProjectRole.commenter) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No tienes permiso para comentar en este proyecto.");
        }
    }

    public void requireRead(UUID projectId, UUID userId) {
        Project project = projectRepository.findById(projectId).orElse(null);
        if (project == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe.");
        }
        if (!project.isPrivateProject()) return;
        if (role(projectId, userId) == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Este proyecto es privado.");
        }
    }

    public void requireManager(UUID projectId, UUID userId) {
        ProjectRole role = role(projectId, userId);
        if (role != ProjectRole.manager) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo un manager del proyecto puede gestionar el equipo.");
        }
    }
}

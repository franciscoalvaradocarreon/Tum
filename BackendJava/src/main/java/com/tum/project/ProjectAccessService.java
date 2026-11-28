package com.tum.project;

import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class ProjectAccessService {

    private final ProjectMemberRepository projectMemberRepository;

    public ProjectAccessService(ProjectMemberRepository projectMemberRepository) {
        this.projectMemberRepository = projectMemberRepository;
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
        if (!isMember(projectId, userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No formas parte de este proyecto.");
        }
    }

    public void requireManager(UUID projectId, UUID userId) {
        ProjectRole role = role(projectId, userId);
        if (role != ProjectRole.manager) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo un manager del proyecto puede gestionar el equipo.");
        }
    }
}

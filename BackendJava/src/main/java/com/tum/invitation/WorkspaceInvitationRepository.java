package com.tum.invitation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface WorkspaceInvitationRepository extends JpaRepository<WorkspaceInvitation, UUID> {

    Optional<WorkspaceInvitation> findByTokenHash(String tokenHash);

    boolean existsByProjectIdAndEmailIgnoreCaseAndAcceptedAtIsNull(UUID projectId, String email);
}

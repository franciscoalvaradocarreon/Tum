package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CrmLeadRepository extends JpaRepository<CrmLead, UUID> {
    List<CrmLead> findAllByWorkspaceIdOrderByUpdatedAtDesc(UUID workspaceId);

    Optional<CrmLead> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}

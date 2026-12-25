package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CrmOpportunityMovementRepository extends JpaRepository<CrmOpportunityMovement, UUID> {
    List<CrmOpportunityMovement> findAllByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);

    List<CrmOpportunityMovement> findAllByOpportunityId(UUID opportunityId);
}

package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CrmOpportunityRepository extends JpaRepository<CrmOpportunity, UUID> {
    List<CrmOpportunity> findAllByWorkspaceIdOrderByUpdatedAtDesc(UUID workspaceId);

    Optional<CrmOpportunity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    long countByWorkspaceIdAndAccountId(UUID workspaceId, UUID accountId);

    long countByWorkspaceIdAndContactId(UUID workspaceId, UUID contactId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update CrmOpportunity o set o.contact = null where o.contact.id = :contactId")
    int clearContact(@Param("contactId") UUID contactId);
}

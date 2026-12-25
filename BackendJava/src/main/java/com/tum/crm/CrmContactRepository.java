package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CrmContactRepository extends JpaRepository<CrmContact, UUID> {
    List<CrmContact> findAllByWorkspaceIdOrderByNameAsc(UUID workspaceId);

    Optional<CrmContact> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    Optional<CrmContact> findFirstByWorkspaceIdAndEmailIgnoreCase(UUID workspaceId, String email);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update CrmContact c set c.account = null where c.account.id = :accountId")
    int clearAccount(@Param("accountId") UUID accountId);
}

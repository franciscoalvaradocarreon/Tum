package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CrmAccountRepository extends JpaRepository<CrmAccount, UUID> {
    List<CrmAccount> findAllByWorkspaceIdOrderByNameAsc(UUID workspaceId);

    Optional<CrmAccount> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    Optional<CrmAccount> findFirstByWorkspaceIdAndNameIgnoreCase(UUID workspaceId, String name);
}

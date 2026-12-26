package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CrmServiceTokenRepository extends JpaRepository<CrmServiceToken, UUID> {

    List<CrmServiceToken> findAllByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);

    Optional<CrmServiceToken> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}

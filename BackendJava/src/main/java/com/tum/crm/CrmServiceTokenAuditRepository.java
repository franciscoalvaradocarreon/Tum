package com.tum.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CrmServiceTokenAuditRepository extends JpaRepository<CrmServiceTokenAudit, UUID> {

    List<CrmServiceTokenAudit> findAllByTokenIdOrderByOccurredAtDesc(UUID tokenId);
}

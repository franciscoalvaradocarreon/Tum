package com.tum.crm;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/**
 * Bitácora de peticiones autenticadas con un token de servicio CRM.
 * No guarda cuerpos de peticiones ni respuestas, solo método, ruta, resultado y momento.
 */
@Entity
@Table(name = "crm_service_token_audit")
@Getter
@Setter
@NoArgsConstructor
public class CrmServiceTokenAudit {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "token_id", nullable = false)
    private UUID tokenId;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(nullable = false, length = 10)
    private String method;

    @Column(nullable = false, length = 255)
    private String path;

    @Column(nullable = false)
    private int status;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;
}

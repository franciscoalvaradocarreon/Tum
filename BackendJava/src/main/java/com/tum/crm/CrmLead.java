package com.tum.crm;

import com.tum.user.User;
import com.tum.workspace.Workspace;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "crm_leads")
@Getter
@Setter
@NoArgsConstructor
public class CrmLead {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workspace_id", nullable = false)
    private Workspace workspace;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 160)
    private String company = "";

    @Column(nullable = false, length = 255)
    private String email = "";

    @Column(nullable = false, length = 40)
    private String phone = "";

    @Column(nullable = false, length = 120)
    private String source = "";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CrmLeadStatus status = CrmLeadStatus.nuevo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id")
    private User owner;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "converted_account_id")
    private CrmAccount convertedAccount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "converted_contact_id")
    private CrmContact convertedContact;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "converted_opportunity_id")
    private CrmOpportunity convertedOpportunity;

    @Column(name = "converted_at")
    private Instant convertedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}

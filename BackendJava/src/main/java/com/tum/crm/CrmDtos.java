package com.tum.crm;

import com.tum.workspace.CrmRole;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class CrmDtos {

    private CrmDtos() {
    }

    public record CrmBootstrapDto(
            boolean enabled,
            String role,
            List<CrmMemberDto> members,
            List<CrmAccountDto> accounts,
            List<CrmContactDto> contacts,
            List<CrmLeadDto> leads,
            List<CrmOpportunityDto> opportunities,
            List<CrmActivityDto> activities,
            List<CrmNoteDto> notes,
            List<CrmOpportunityMovementDto> movements
    ) {
    }

    public record CrmMemberDto(
            UUID id,
            String name,
            String email,
            String role,
            boolean owner
    ) {
    }

    public record CrmAccountDto(
            UUID id,
            String name,
            String website,
            String industry,
            String phone,
            String description,
            UUID ownerId,
            UUID createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CrmContactDto(
            UUID id,
            UUID accountId,
            String name,
            String email,
            String phone,
            String jobTitle,
            String notes,
            UUID createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CrmLeadDto(
            UUID id,
            String name,
            String company,
            String email,
            String phone,
            String source,
            String status,
            UUID ownerId,
            String notes,
            UUID convertedAccountId,
            UUID convertedContactId,
            UUID convertedOpportunityId,
            Instant convertedAt,
            UUID createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CrmOpportunityDto(
            UUID id,
            UUID accountId,
            UUID contactId,
            String name,
            String description,
            String stage,
            BigDecimal amount,
            String currency,
            int probability,
            LocalDate expectedCloseDate,
            String source,
            UUID ownerId,
            String lostReason,
            Instant wonAt,
            Instant lostAt,
            UUID projectId,
            UUID createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CrmActivityDto(
            UUID id,
            String type,
            String subject,
            String description,
            String targetType,
            UUID targetId,
            UUID ownerId,
            Instant occurredAt,
            Instant dueAt,
            boolean completed,
            UUID createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CrmNoteDto(
            UUID id,
            String targetType,
            UUID targetId,
            String body,
            UUID authorId,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CrmOpportunityMovementDto(
            UUID id,
            UUID opportunityId,
            String fromStage,
            String toStage,
            UUID actorId,
            Instant createdAt
    ) {
    }

    public record CrmSettingsRequest(@NotNull(message = "Indica si el CRM est\u00e1 activo.") Boolean enabled) {
    }

    public record CrmMemberRoleRequest(@NotNull(message = "Elige un rol CRM.") CrmRole role) {
    }

    public record AccountRequest(
            @NotBlank(message = "Escribe el nombre de la cuenta.")
            @Size(max = 160, message = "El nombre es demasiado largo.")
            String name,
            @Size(max = 255, message = "El sitio web es demasiado largo.")
            String website,
            @Size(max = 100, message = "La industria es demasiado larga.")
            String industry,
            @Size(max = 40, message = "El tel\u00e9fono es demasiado largo.")
            String phone,
            @Size(max = 4000, message = "La descripci\u00f3n es demasiado larga.")
            String description,
            UUID ownerId
    ) {
    }

    public record ContactRequest(
            UUID accountId,
            @NotBlank(message = "Escribe el nombre del contacto.")
            @Size(max = 160, message = "El nombre es demasiado largo.")
            String name,
            @Email(message = "Escribe un correo v\u00e1lido.")
            @Size(max = 255, message = "El correo es demasiado largo.")
            String email,
            @Size(max = 40, message = "El tel\u00e9fono es demasiado largo.")
            String phone,
            @Size(max = 120, message = "El puesto es demasiado largo.")
            String jobTitle,
            @Size(max = 4000, message = "Las notas son demasiado largas.")
            String notes
    ) {
    }

    public record LeadRequest(
            @NotBlank(message = "Escribe el nombre del lead.")
            @Size(max = 160, message = "El nombre es demasiado largo.")
            String name,
            @Size(max = 160, message = "La empresa es demasiado larga.")
            String company,
            @Email(message = "Escribe un correo v\u00e1lido.")
            @Size(max = 255, message = "El correo es demasiado largo.")
            String email,
            @Size(max = 40, message = "El tel\u00e9fono es demasiado largo.")
            String phone,
            @Size(max = 120, message = "El origen es demasiado largo.")
            String source,
            CrmLeadStatus status,
            UUID ownerId,
            @Size(max = 4000, message = "Las notas son demasiado largas.")
            String notes
    ) {
    }

    public record LeadConvertRequest(
            @Size(max = 200, message = "El nombre de la oportunidad es demasiado largo.")
            String opportunityName,
            @DecimalMin(value = "0", message = "El importe no puede ser negativo.")
            @Digits(integer = 12, fraction = 2, message = "El importe tiene demasiados d\u00edgitos.")
            BigDecimal amount,
            LocalDate expectedCloseDate
    ) {
    }

    public record CreateOpportunityRequest(
            @NotNull(message = "Elige una cuenta.")
            UUID accountId,
            UUID contactId,
            @NotBlank(message = "Escribe el nombre de la oportunidad.")
            @Size(max = 200, message = "El nombre es demasiado largo.")
            String name,
            @Size(max = 4000, message = "La descripci\u00f3n es demasiado larga.")
            String description,
            @DecimalMin(value = "0", message = "El importe no puede ser negativo.")
            @Digits(integer = 12, fraction = 2, message = "El importe tiene demasiados d\u00edgitos.")
            BigDecimal amount,
            @Size(min = 3, max = 3, message = "La moneda debe tener 3 letras.")
            String currency,
            LocalDate expectedCloseDate,
            @Size(max = 120, message = "El origen es demasiado largo.")
            String source,
            UUID ownerId
    ) {
    }

    public record UpdateOpportunityRequest(
            @NotNull(message = "Elige una cuenta.")
            UUID accountId,
            UUID contactId,
            @NotBlank(message = "Escribe el nombre de la oportunidad.")
            @Size(max = 200, message = "El nombre es demasiado largo.")
            String name,
            @Size(max = 4000, message = "La descripci\u00f3n es demasiado larga.")
            String description,
            @NotNull(message = "Elige una etapa.")
            CrmOpportunityStage stage,
            @NotNull(message = "Escribe el importe.")
            @DecimalMin(value = "0", message = "El importe no puede ser negativo.")
            @Digits(integer = 12, fraction = 2, message = "El importe tiene demasiados d\u00edgitos.")
            BigDecimal amount,
            @Size(min = 3, max = 3, message = "La moneda debe tener 3 letras.")
            String currency,
            @Min(value = 0, message = "La probabilidad m\u00ednima es 0.")
            @Max(value = 100, message = "La probabilidad m\u00e1xima es 100.")
            Integer probability,
            LocalDate expectedCloseDate,
            @Size(max = 120, message = "El origen es demasiado largo.")
            String source,
            UUID ownerId,
            @Size(max = 300, message = "El motivo de p\u00e9rdida es demasiado largo.")
            String lostReason
    ) {
    }

    public record ActivityRequest(
            @NotNull(message = "Elige un tipo de actividad.")
            CrmActivityType type,
            @NotBlank(message = "Escribe el asunto.")
            @Size(max = 200, message = "El asunto es demasiado largo.")
            String subject,
            @Size(max = 4000, message = "La descripci\u00f3n es demasiado larga.")
            String description,
            @NotNull(message = "Elige a qu\u00e9 pertenece la actividad.")
            CrmTargetType targetType,
            @NotNull(message = "Elige a qu\u00e9 pertenece la actividad.")
            UUID targetId,
            UUID ownerId,
            Instant occurredAt,
            Instant dueAt,
            Boolean completed
    ) {
    }

    public record NoteRequest(
            @NotNull(message = "Elige a qu\u00e9 pertenece la nota.")
            CrmTargetType targetType,
            @NotNull(message = "Elige a qu\u00e9 pertenece la nota.")
            UUID targetId,
            @NotBlank(message = "Escribe la nota.")
            @Size(max = 4000, message = "La nota es demasiado larga.")
            String body
    ) {
    }

    public record NoteUpdateRequest(
            @NotBlank(message = "Escribe la nota.")
            @Size(max = 4000, message = "La nota es demasiado larga.")
            String body
    ) {
    }
}

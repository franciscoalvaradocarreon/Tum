package com.tum.notification;

import com.tum.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_preferences")
@Getter
@Setter
@NoArgsConstructor
public class NotificationPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "email_enabled", nullable = false)
    private boolean emailEnabled = true;

    @Column(name = "email_assigned", nullable = false)
    private boolean emailAssigned = true;

    @Column(name = "email_mentioned", nullable = false)
    private boolean emailMentioned = true;

    @Column(name = "email_comments", nullable = false)
    private boolean emailComments;

    @Column(name = "email_status", nullable = false)
    private boolean emailStatus;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}

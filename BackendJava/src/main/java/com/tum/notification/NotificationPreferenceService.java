package com.tum.notification;

import com.tum.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class NotificationPreferenceService {

    private final NotificationPreferenceRepository repository;

    public NotificationPreferenceService(NotificationPreferenceRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public NotificationPreferenceDtos.Preference response(User user) {
        return repository.findByUserId(user.getId())
                .map(this::toResponse)
                .orElseGet(NotificationPreferenceDtos.Preference::defaults);
    }

    @Transactional
    public NotificationPreferenceDtos.Preference update(User user, NotificationPreferenceDtos.Preference request) {
        NotificationPreference preference = repository.findByUserId(user.getId())
                .orElseGet(() -> {
                    NotificationPreference created = new NotificationPreference();
                    created.setUser(user);
                    return created;
                });
        preference.setEmailEnabled(request.emailEnabled());
        preference.setEmailAssigned(request.emailAssigned());
        preference.setEmailMentioned(request.emailMentioned());
        preference.setEmailComments(request.emailComments());
        preference.setEmailStatus(request.emailStatus());
        preference.setUpdatedAt(Instant.now());
        return toResponse(repository.save(preference));
    }

    public boolean allowsEmail(User user, String type) {
        NotificationPreferenceDtos.Preference preference = response(user);
        if (!preference.emailEnabled()) return false;
        return switch (type) {
            case "assigned" -> preference.emailAssigned();
            case "mention" -> preference.emailMentioned();
            case "comment" -> preference.emailComments();
            case "status" -> preference.emailStatus();
            default -> false;
        };
    }

    private NotificationPreferenceDtos.Preference toResponse(NotificationPreference preference) {
        return new NotificationPreferenceDtos.Preference(
                preference.isEmailEnabled(),
                preference.isEmailAssigned(),
                preference.isEmailMentioned(),
                preference.isEmailComments(),
                preference.isEmailStatus()
        );
    }
}

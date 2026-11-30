package com.tum.notification;

public final class NotificationPreferenceDtos {

    private NotificationPreferenceDtos() {
    }

    public record Preference(
            boolean emailEnabled,
            boolean emailAssigned,
            boolean emailMentioned,
            boolean emailComments,
            boolean emailStatus
    ) {
        public static Preference defaults() {
            return new Preference(true, true, true, false, false);
        }
    }
}

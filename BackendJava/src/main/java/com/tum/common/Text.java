package com.tum.common;

import java.util.Locale;

public final class Text {

    private Text() {
    }

    public static String initials(String name) {
        if (name == null || name.isBlank()) return "?";
        String[] parts = name.trim().split("\\s+");
        StringBuilder initials = new StringBuilder();
        for (int index = 0; index < Math.min(2, parts.length); index++) {
            if (!parts[index].isEmpty()) {
                initials.append(parts[index].substring(0, 1).toUpperCase(Locale.ROOT));
            }
        }
        return initials.isEmpty() ? "?" : initials.toString();
    }

    public static String normalizeLabel(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
}

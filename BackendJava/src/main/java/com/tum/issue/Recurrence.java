package com.tum.issue;

import java.time.Duration;
import java.time.Instant;

public enum Recurrence {
    none,
    daily,
    weekly,
    monthly;

    public Instant next(Instant from) {
        return switch (this) {
            case daily -> from.plus(Duration.ofDays(1));
            case weekly -> from.plus(Duration.ofDays(7));
            case monthly -> from.plus(Duration.ofDays(30));
            case none -> null;
        };
    }
}

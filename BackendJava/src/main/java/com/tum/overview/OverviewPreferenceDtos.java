package com.tum.overview;

import java.util.List;

public final class OverviewPreferenceDtos {

    private OverviewPreferenceDtos() {
    }

    public record Preference(List<String> order, List<String> hidden) {
    }
}

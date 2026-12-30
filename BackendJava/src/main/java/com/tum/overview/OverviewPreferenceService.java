package com.tum.overview;

import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class OverviewPreferenceService {

    public static final List<String> DEFAULT_ORDER = List.of(
            "work-summary",
            "planning",
            "chat",
            "tickets",
            "crm",
            "my-work",
            "team-load",
            "activity"
    );
    private static final Set<String> ALLOWED = Set.copyOf(DEFAULT_ORDER);

    private final OverviewPreferenceRepository repository;

    public OverviewPreferenceService(OverviewPreferenceRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public OverviewPreferenceDtos.Preference response(UUID userId, UUID workspaceId) {
        return repository.findByUserIdAndWorkspaceId(userId, workspaceId)
                .map(this::toResponse)
                .orElseGet(this::defaults);
    }

    @Transactional
    public OverviewPreferenceDtos.Preference update(
            UUID userId,
            UUID workspaceId,
            OverviewPreferenceDtos.Preference request
    ) {
        if (request == null || request.order() == null || request.order().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El orden de los widgets es obligatorio.");
        }
        List<String> order = normalizeOrder(request.order());
        List<String> hidden = normalizeHidden(request.hidden());
        OverviewPreference preference = repository.findByUserIdAndWorkspaceId(userId, workspaceId)
                .orElseGet(() -> {
                    OverviewPreference created = new OverviewPreference();
                    created.setUserId(userId);
                    created.setWorkspaceId(workspaceId);
                    return created;
                });
        preference.setWidgetOrder(String.join(",", order));
        preference.setHiddenWidgets(String.join(",", hidden));
        preference.setUpdatedAt(Instant.now());
        return toResponse(repository.save(preference));
    }

    private OverviewPreferenceDtos.Preference toResponse(OverviewPreference preference) {
        return new OverviewPreferenceDtos.Preference(
                normalizeOrder(parse(preference.getWidgetOrder())),
                normalizeHidden(parse(preference.getHiddenWidgets()))
        );
    }

    private OverviewPreferenceDtos.Preference defaults() {
        return new OverviewPreferenceDtos.Preference(DEFAULT_ORDER, List.of());
    }

    /**
     * Acepta solo identificadores conocidos, sin duplicados. Los widgets nuevos
     * de versiones futuras se agregan al final con el orden predeterminado.
     */
    private List<String> normalizeOrder(List<String> raw) {
        List<String> result = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String id : raw == null ? List.<String>of() : raw) {
            if (id == null || !ALLOWED.contains(id)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "El resumen contiene un widget desconocido.");
            }
            if (!seen.add(id)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "El orden del resumen contiene widgets repetidos.");
            }
            result.add(id);
        }
        for (String id : DEFAULT_ORDER) {
            if (seen.add(id)) result.add(id);
        }
        return List.copyOf(result);
    }

    private List<String> normalizeHidden(List<String> raw) {
        Set<String> result = new LinkedHashSet<>();
        for (String id : raw == null ? List.<String>of() : raw) {
            if (id == null || !ALLOWED.contains(id)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "El resumen contiene un widget desconocido.");
            }
            if (!result.add(id)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "La selección del resumen contiene widgets repetidos.");
            }
        }
        return List.copyOf(result);
    }

    private List<String> parse(String value) {
        if (value == null || value.isBlank()) return List.of();
        return Arrays.stream(value.split(","))
                .map(String::trim)
                .filter(part -> !part.isEmpty())
                .toList();
    }
}

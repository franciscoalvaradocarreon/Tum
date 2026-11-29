package com.tum.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class VersionController {

    private final String version;
    private final String commit;
    private final String buildDate;

    public VersionController(
            @Value("${APP_VERSION:dev}") String version,
            @Value("${GIT_COMMIT:desconocido}") String commit,
            @Value("${BUILD_DATE:desconocido}") String buildDate
    ) {
        this.version = version;
        this.commit = commit;
        this.buildDate = buildDate;
    }

    @GetMapping("/version")
    public Map<String, String> version() {
        Map<String, String> result = new LinkedHashMap<>();
        result.put("aplicacion", "TUM");
        result.put("version", version);
        result.put("commit", commit);
        result.put("construido", buildDate);
        result.put("estado", "ok");
        return result;
    }
}

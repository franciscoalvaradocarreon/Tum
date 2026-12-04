package com.tum.ratelimit;

import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class ApiRateLimitService {

    private final ApiRateLimitRepository repository;

    public ApiRateLimitService(ApiRateLimitRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void check(String key, int limit, int windowSeconds) {
        Instant now = Instant.now();
        ApiRateLimit bucket = repository.findForUpdate(key).orElseGet(() -> {
            ApiRateLimit created = new ApiRateLimit();
            created.setKey(key);
            created.setWindowStartedAt(now);
            created.setRequests(0);
            return created;
        });
        if (bucket.getWindowStartedAt().isBefore(now.minus(windowSeconds, ChronoUnit.SECONDS))) {
            bucket.setWindowStartedAt(now);
            bucket.setRequests(0);
        }
        if (bucket.getRequests() >= limit) {
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Demasiadas peticiones. Espera un momento antes de continuar."
            );
        }
        bucket.setRequests(bucket.getRequests() + 1);
        repository.save(bucket);
    }

    @Scheduled(cron = "0 20 * * * *")
    @Transactional
    public void cleanup() {
        repository.deleteByWindowStartedAtBefore(Instant.now().minus(2, ChronoUnit.HOURS));
    }
}

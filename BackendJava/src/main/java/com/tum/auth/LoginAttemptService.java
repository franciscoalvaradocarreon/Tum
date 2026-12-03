package com.tum.auth;

import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Límite de intentos de login compartido por todas las instancias.
 * El estado vive en PostgreSQL, no en la memoria de una JVM.
 */
@Service
public class LoginAttemptService {

    private static final int MAX_FAILURES = 5;
    private static final long WINDOW_MINUTES = 15;
    private static final long BLOCK_MINUTES = 15;

    private final LoginAttemptRepository repository;

    public LoginAttemptService(LoginAttemptRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public void check(String email, String ip) {
        Instant now = Instant.now();
        checkKey(emailKey(email), now);
        checkKey(ipKey(ip), now);
    }

    @Transactional
    public void failure(String email, String ip) {
        Instant now = Instant.now();
        record(emailKey(email), now);
        record(ipKey(ip), now);
    }

    @Transactional
    public void success(String email, String ip) {
        repository.deleteById(emailKey(email));
        repository.deleteById(ipKey(ip));
    }

    @Scheduled(cron = "0 15 * * * *")
    @Transactional
    public void cleanup() {
        repository.deleteByWindowStartedAtBefore(Instant.now().minus(1, ChronoUnit.DAYS));
    }

    private String emailKey(String email) {
        return "email:" + email.toLowerCase();
    }

    private String ipKey(String ip) {
        return "ip:" + ip;
    }

    private void checkKey(String key, Instant now) {
        repository.findById(key).ifPresent(attempt -> {
            if (attempt.getBlockedUntil() != null && attempt.getBlockedUntil().isAfter(now)) {
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Demasiados intentos. Espera unos minutos antes de volver a intentar."
                );
            }
        });
    }

    private void record(String key, Instant now) {
        LoginAttempt attempt = repository.findForUpdate(key).orElseGet(() -> {
            LoginAttempt created = new LoginAttempt();
            created.setKey(key);
            created.setWindowStartedAt(now);
            created.setFailures(0);
            return created;
        });

        if (attempt.getWindowStartedAt().isBefore(now.minus(WINDOW_MINUTES, ChronoUnit.MINUTES))) {
            attempt.setFailures(1);
            attempt.setWindowStartedAt(now);
            attempt.setBlockedUntil(null);
        } else {
            attempt.setFailures(attempt.getFailures() + 1);
            if (attempt.getFailures() >= MAX_FAILURES) {
                attempt.setBlockedUntil(now.plus(BLOCK_MINUTES, ChronoUnit.MINUTES));
            }
        }
        repository.save(attempt);
    }
}

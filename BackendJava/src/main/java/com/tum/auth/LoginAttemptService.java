package com.tum.auth;

import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class LoginAttemptService {

    private static final int MAX_FAILURES = 5;
    private static final long WINDOW_MINUTES = 15;
    private static final long BLOCK_MINUTES = 15;

    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();

    public void check(String email, String ip) {
        Instant now = Instant.now();
        checkKey(email.toLowerCase(), now);
        checkKey("ip:" + ip, now);
    }

    public void failure(String email, String ip) {
        Instant now = Instant.now();
        record(email.toLowerCase(), now);
        record("ip:" + ip, now);
    }

    public void success(String email, String ip) {
        attempts.remove(email.toLowerCase());
        attempts.remove("ip:" + ip);
    }

    private void checkKey(String key, Instant now) {
        Attempt attempt = attempts.get(key);
        if (attempt != null && attempt.blockedUntil != null && attempt.blockedUntil.isAfter(now)) {
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Demasiados intentos. Espera unos minutos antes de volver a intentar."
            );
        }
    }

    private void record(String key, Instant now) {
        Attempt attempt = attempts.get(key);
        if (attempt == null || attempt.first.isBefore(now.minus(WINDOW_MINUTES, ChronoUnit.MINUTES))) {
            attempts.put(key, new Attempt(1, now, null));
            return;
        }
        int failures = attempt.failures + 1;
        Instant blockedUntil = failures >= MAX_FAILURES ? now.plus(BLOCK_MINUTES, ChronoUnit.MINUTES) : null;
        attempts.put(key, new Attempt(failures, attempt.first, blockedUntil));
    }

    private record Attempt(int failures, Instant first, Instant blockedUntil) {
    }
}

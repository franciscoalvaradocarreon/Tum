package com.tum.ratelimit;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface ApiRateLimitRepository extends JpaRepository<ApiRateLimit, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select limit from ApiRateLimit limit where limit.key = :key")
    Optional<ApiRateLimit> findForUpdate(@Param("key") String key);

    long deleteByWindowStartedAtBefore(Instant cutoff);
}

package com.tum.ratelimit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "api_rate_limits")
@Getter
@Setter
@NoArgsConstructor
public class ApiRateLimit {

    @Id
    @Column(name = "bucket_key", nullable = false, length = 300)
    private String key;

    @Column(name = "window_started_at", nullable = false)
    private Instant windowStartedAt;

    @Column(nullable = false)
    private int requests;
}

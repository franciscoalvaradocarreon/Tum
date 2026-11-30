package com.tum;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class TumApplication {
    public static void main(String[] args) {
        SpringApplication.run(TumApplication.class, args);
    }
}

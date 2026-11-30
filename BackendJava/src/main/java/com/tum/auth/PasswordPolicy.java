package com.tum.auth;

import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;

public final class PasswordPolicy {

    private PasswordPolicy() {
    }

    public static void validate(String password) {
        if (password == null || password.length() < 10) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "La contraseña debe tener al menos 10 caracteres."
            );
        }
        if (!password.matches(".*[A-Za-z].*") || !password.matches(".*[0-9].*")) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "La contraseña debe incluir al menos una letra y un número."
            );
        }
    }
}

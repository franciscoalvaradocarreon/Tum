package com.tum.reset;

import com.tum.common.ApiException;
import com.tum.common.SecureTokens;
import com.tum.notification.EmailService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Optional;

@Service
public class PasswordResetService {

    private final PasswordResetTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final String frontendUrl;

    public PasswordResetService(
            PasswordResetTokenRepository tokenRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService,
            @Value("${app.frontend-url:http://127.0.0.1:5180}") String frontendUrl
    ) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.frontendUrl = frontendUrl;
    }

    @Transactional
    public Optional<String> request(String email) {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(normalized).orElse(null);
        if (user == null) return Optional.empty();

        String raw = SecureTokens.random();
        PasswordResetToken token = new PasswordResetToken();
        token.setUser(user);
        token.setTokenHash(SecureTokens.hash(raw));
        token.setCreatedAt(Instant.now());
        token.setExpiresAt(Instant.now().plus(1, ChronoUnit.HOURS));
        tokenRepository.save(token);

        String link = frontendUrl + "/#/reset/" + raw;
        emailService.send(
                normalized,
                "Recupera tu contraseña de Tum",
                "Abre este enlace para definir una nueva contraseña: " + link
        );
        return Optional.of(link);
    }

    @Transactional
    public void reset(String rawToken, String newPassword) {
        if (newPassword == null || newPassword.length() < 8) {
            throw new ApiException(org.springframework.http.HttpStatus.BAD_REQUEST, "La contraseña debe tener al menos 8 caracteres.");
        }
        PasswordResetToken token = tokenRepository.findByTokenHash(SecureTokens.hash(rawToken))
                .orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.NOT_FOUND, "El enlace no es válido."));
        if (token.getUsedAt() != null) {
            throw new ApiException(org.springframework.http.HttpStatus.CONFLICT, "El enlace ya fue utilizado.");
        }
        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(org.springframework.http.HttpStatus.GONE, "El enlace expiró.");
        }
        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        token.setUsedAt(Instant.now());
    }
}

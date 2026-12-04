package com.tum.auth;

import com.tum.common.ApiException;
import com.tum.common.SecureTokens;
import com.tum.user.User;
import com.tum.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class MfaService {

    private final UserRepository userRepository;
    private final MfaRecoveryCodeRepository recoveryRepository;

    public MfaService(UserRepository userRepository, MfaRecoveryCodeRepository recoveryRepository) {
        this.userRepository = userRepository;
        this.recoveryRepository = recoveryRepository;
    }

    @Transactional
    public Setup setup(User user) {
        if (user.isMfaEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "MFA ya está activo.");
        }
        String secret = Totp.generateSecret();
        user.setMfaSecret(secret);
        userRepository.save(user);
        return new Setup(secret, Totp.uri(user.getEmail(), secret));
    }

    @Transactional
    public List<String> enable(User user, String code) {
        if (user.isMfaEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "MFA ya está activo.");
        }
        if (!Totp.verify(user.getMfaSecret(), code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El código no es válido.");
        }
        user.setMfaEnabled(true);
        userRepository.save(user);
        recoveryRepository.deleteAll(recoveryRepository.findAllByUserIdAndUsedAtIsNull(user.getId()));
        List<String> codes = new ArrayList<>();
        for (int index = 0; index < 8; index++) {
            String raw = Totp.recoveryCode();
            codes.add(raw);
            MfaRecoveryCode recovery = new MfaRecoveryCode();
            recovery.setUser(user);
            recovery.setCodeHash(SecureTokens.hash(raw));
            recovery.setCreatedAt(Instant.now());
            recoveryRepository.save(recovery);
        }
        return codes;
    }

    @Transactional
    public void disable(User user, String code) {
        if (!user.isMfaEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "MFA no está activo.");
        }
        if (!verify(user, code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El código no es válido.");
        }
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        userRepository.save(user);
        recoveryRepository.deleteAll(recoveryRepository.findAllByUserIdAndUsedAtIsNull(user.getId()));
    }

    @Transactional
    public boolean verify(User user, String code) {
        if (user.getMfaSecret() != null && Totp.verify(user.getMfaSecret(), code)) return true;
        String normalized = code == null ? "" : code.trim().toUpperCase();
        return recoveryRepository.findByUserIdAndCodeHashAndUsedAtIsNull(user.getId(), SecureTokens.hash(normalized))
                .map(recovery -> {
                    recovery.setUsedAt(Instant.now());
                    recoveryRepository.save(recovery);
                    return true;
                })
                .orElse(false);
    }

    public record Setup(String secret, String uri) {
    }
}

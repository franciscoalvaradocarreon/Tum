package com.tum.auth;

import com.tum.common.ApiException;
import com.tum.user.User;
import com.tum.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth/mfa")
public class MfaController {

    private final MfaService mfaService;
    private final UserRepository userRepository;

    public MfaController(MfaService mfaService, UserRepository userRepository) {
        this.mfaService = mfaService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public Map<String, Object> status(@AuthenticationPrincipal AuthPrincipal principal) {
        User user = user(principal);
        return Map.of("enabled", user.isMfaEnabled(), "setupAvailable", !user.isMfaEnabled());
    }

    @PostMapping("/setup")
    public MfaService.Setup setup(@AuthenticationPrincipal AuthPrincipal principal) {
        return mfaService.setup(user(principal));
    }

    @PostMapping("/enable")
    public Map<String, List<String>> enable(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody CodeRequest request
    ) {
        return Map.of("recoveryCodes", mfaService.enable(user(principal), request.code()));
    }

    @PostMapping("/disable")
    public Map<String, Boolean> disable(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody CodeRequest request
    ) {
        mfaService.disable(user(principal), request.code());
        return Map.of("enabled", false);
    }

    private User user(AuthPrincipal principal) {
        return userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
    }

    public record CodeRequest(@NotBlank(message = "Escribe el código.") String code) {
    }
}

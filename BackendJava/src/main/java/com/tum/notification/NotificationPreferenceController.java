package com.tum.notification;

import com.tum.auth.AuthPrincipal;
import com.tum.user.User;
import com.tum.user.UserRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notification-preferences")
public class NotificationPreferenceController {

    private final NotificationPreferenceService preferenceService;
    private final UserRepository userRepository;

    public NotificationPreferenceController(
            NotificationPreferenceService preferenceService,
            UserRepository userRepository
    ) {
        this.preferenceService = preferenceService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public NotificationPreferenceDtos.Preference get(@AuthenticationPrincipal AuthPrincipal principal) {
        return preferenceService.response(user(principal));
    }

    @PutMapping
    public NotificationPreferenceDtos.Preference update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody NotificationPreferenceDtos.Preference request
    ) {
        return preferenceService.update(user(principal), request);
    }

    private User user(AuthPrincipal principal) {
        return userRepository.findById(principal.userId()).orElseThrow();
    }
}

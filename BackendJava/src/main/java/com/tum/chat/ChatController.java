package com.tum.chat;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private final ChatService service;

    public ChatController(ChatService service) {
        this.service = service;
    }

    @GetMapping
    public List<ChatDtos.ChatMessageDto> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestParam(required = false) UUID withUserId
    ) {
        return service.list(principal, withUserId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChatDtos.ChatMessageDto send(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody ChatDtos.SendMessageRequest request
    ) {
        return service.send(principal, request.recipientId(), request.body());
    }
}

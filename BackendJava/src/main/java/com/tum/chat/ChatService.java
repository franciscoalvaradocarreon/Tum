package com.tum.chat;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class ChatService {

    private final ChatMessageRepository messages;
    private final UserRepository users;
    private final WorkspaceRepository workspaces;
    private final WorkspaceMemberRepository members;

    public ChatService(
            ChatMessageRepository messages,
            UserRepository users,
            WorkspaceRepository workspaces,
            WorkspaceMemberRepository members
    ) {
        this.messages = messages;
        this.users = users;
        this.workspaces = workspaces;
        this.members = members;
    }

    @Transactional(readOnly = true)
    public List<ChatDtos.ChatMessageDto> list(AuthPrincipal principal, UUID withUserId) {
        if (withUserId != null) {
            requireMember(principal.workspaceId(), withUserId);
        }
        List<ChatMessage> result = withUserId == null
                ? messages.general(principal.workspaceId())
                : messages.direct(principal.workspaceId(), principal.userId(), withUserId);
        return result.stream().map(this::dto).toList();
    }

    @Transactional
    public ChatDtos.ChatMessageDto send(AuthPrincipal principal, UUID recipientId, String body) {
        if (recipientId != null) {
            requireMember(principal.workspaceId(), recipientId);
        }
        var workspace = workspaces.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El espacio no existe."));
        var sender = users.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        var recipient = recipientId == null ? null : users.findById(recipientId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La persona no existe."));
        ChatMessage message = new ChatMessage();
        message.setWorkspace(workspace);
        message.setSender(sender);
        message.setRecipient(recipient);
        message.setBody(body.trim());
        message.setCreatedAt(Instant.now());
        return dto(messages.save(message));
    }

    private void requireMember(UUID workspaceId, UUID userId) {
        if (!members.existsByWorkspaceIdAndUserId(workspaceId, userId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "La persona no pertenece al espacio.");
        }
    }

    private ChatDtos.ChatMessageDto dto(ChatMessage message) {
        User sender = message.getSender();
        return new ChatDtos.ChatMessageDto(
                message.getId(), sender.getId(), sender.getName(),
                com.tum.common.Text.initials(sender.getName()), sender.getTone(),
                message.getRecipient() == null ? null : message.getRecipient().getId(),
                message.getBody(), message.getCreatedAt()
        );
    }
}

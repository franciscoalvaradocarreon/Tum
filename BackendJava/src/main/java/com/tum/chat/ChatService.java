package com.tum.chat;

import com.tum.attachment.AttachmentStorageService;
import com.tum.attachment.MalwareScanService;
import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.common.Text;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ChatService {

    private final ChatMessageRepository messages;
    private final ChatAttachmentRepository attachments;
    private final ChatReadRepository reads;
    private final UserRepository users;
    private final WorkspaceRepository workspaces;
    private final WorkspaceMemberRepository members;
    private final AttachmentStorageService storage;
    private final MalwareScanService malwareScan;

    public ChatService(
            ChatMessageRepository messages,
            ChatAttachmentRepository attachments,
            ChatReadRepository reads,
            UserRepository users,
            WorkspaceRepository workspaces,
            WorkspaceMemberRepository members,
            AttachmentStorageService storage,
            MalwareScanService malwareScan
    ) {
        this.messages = messages;
        this.attachments = attachments;
        this.reads = reads;
        this.users = users;
        this.workspaces = workspaces;
        this.members = members;
        this.storage = storage;
        this.malwareScan = malwareScan;
    }

    @Transactional(readOnly = true)
    public List<ChatDtos.ChatMessageDto> list(AuthPrincipal principal, UUID withUserId) {
        if (withUserId != null) requireMember(principal.workspaceId(), withUserId);
        List<ChatMessage> result = withUserId == null
                ? messages.general(principal.workspaceId())
                : messages.direct(principal.workspaceId(), principal.userId(), withUserId);
        return result.stream().map(this::dto).toList();
    }

    @Transactional(readOnly = true)
    public ChatDtos.UnreadDto unread(AuthPrincipal principal) {
        Instant generalSince = reads.findByWorkspaceIdAndUserIdAndPeerIsNull(principal.workspaceId(), principal.userId())
                .map(ChatRead::getLastReadAt).orElse(Instant.EPOCH);
        long general = messages.countGeneralUnread(principal.workspaceId(), principal.userId(), generalSince);
        Map<UUID, Long> direct = new LinkedHashMap<>();
        long total = general;
        for (var member : members.findAllByWorkspaceId(principal.workspaceId())) {
            UUID peerId = member.getUser().getId();
            if (peerId.equals(principal.userId())) continue;
            Instant since = reads.findByWorkspaceIdAndUserIdAndPeerId(principal.workspaceId(), principal.userId(), peerId)
                    .map(ChatRead::getLastReadAt).orElse(Instant.EPOCH);
            long count = messages.countDirectUnread(principal.workspaceId(), principal.userId(), peerId, since);
            if (count > 0) direct.put(peerId, count);
            total += count;
        }
        return new ChatDtos.UnreadDto(total, general, direct);
    }

    @Transactional
    public void markRead(AuthPrincipal principal, UUID peerId) {
        if (peerId != null) requireMember(principal.workspaceId(), peerId);
        var workspace = workspaces.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El espacio no existe."));
        var user = users.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        ChatRead read = peerId == null
                ? reads.findByWorkspaceIdAndUserIdAndPeerIsNull(principal.workspaceId(), principal.userId()).orElseGet(ChatRead::new)
                : reads.findByWorkspaceIdAndUserIdAndPeerId(principal.workspaceId(), principal.userId(), peerId).orElseGet(ChatRead::new);
        read.setWorkspace(workspace);
        read.setUser(user);
        read.setPeer(peerId == null ? null : users.findById(peerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La persona no existe.")));
        read.setLastReadAt(Instant.now());
        reads.save(read);
    }

    @Transactional
    public ChatDtos.ChatMessageDto send(AuthPrincipal principal, UUID recipientId, String body) {
        if (recipientId != null) requireMember(principal.workspaceId(), recipientId);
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
        message.setBody(body == null ? "" : body.trim());
        message.setCreatedAt(Instant.now());
        return dto(messages.save(message));
    }

    @Transactional
    public ChatDtos.AttachmentDto upload(AuthPrincipal principal, UUID messageId, MultipartFile file) {
        ChatMessage message = messages.findById(messageId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El mensaje no existe."));
        if (!message.getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El mensaje no existe.");
        }
        if (!message.getSender().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo quien escribió el mensaje puede adjuntar archivos.");
        }
        try {
            malwareScan.scan(file.getInputStream(), file.getOriginalFilename());
        } catch (java.io.IOException error) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No se pudo leer el archivo.");
        }
        AttachmentStorageService.StoredFile stored = storage.store(file, principal.workspaceId(), messageId);
        ChatAttachment attachment = new ChatAttachment();
        attachment.setMessage(message);
        attachment.setOriginalName(stored.originalName());
        attachment.setContentType(stored.contentType());
        attachment.setSizeBytes(stored.size());
        attachment.setStorageKey(stored.storageKey());
        attachment.setCreatedAt(Instant.now());
        ChatAttachment saved = attachments.save(attachment);
        return new ChatDtos.AttachmentDto(saved.getId(), saved.getOriginalName(), saved.getContentType(), saved.getSizeBytes());
    }

    @Transactional(readOnly = true)
    public Download download(AuthPrincipal principal, UUID attachmentId) {
        ChatAttachment attachment = attachments.findById(attachmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El archivo no existe."));
        if (attachment.getDeletedAt() != null || !attachment.getMessage().getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El archivo no existe.");
        }
        return new Download(attachment, storage.resolve(attachment.getStorageKey()));
    }

    public record Download(ChatAttachment attachment, java.nio.file.Path path) {
    }

    private void requireMember(UUID workspaceId, UUID userId) {
        if (!members.existsByWorkspaceIdAndUserId(workspaceId, userId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "La persona no pertenece al espacio.");
        }
    }

    private ChatDtos.ChatMessageDto dto(ChatMessage message) {
        User sender = message.getSender();
        List<ChatDtos.AttachmentDto> files = attachments.findAllByMessageIdAndDeletedAtIsNullOrderByCreatedAtAsc(message.getId())
                .stream()
                .map(file -> new ChatDtos.AttachmentDto(file.getId(), file.getOriginalName(), file.getContentType(), file.getSizeBytes()))
                .toList();
        return new ChatDtos.ChatMessageDto(
                message.getId(), sender.getId(), sender.getName(), Text.initials(sender.getName()), sender.getTone(),
                message.getRecipient() == null ? null : message.getRecipient().getId(),
                message.getBody(), message.getCreatedAt(), files
        );
    }
}

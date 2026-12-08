package com.tum.chat;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ChatReadRepository extends JpaRepository<ChatRead, UUID> {
    Optional<ChatRead> findByWorkspaceIdAndUserIdAndPeerIsNull(UUID workspaceId, UUID userId);
    Optional<ChatRead> findByWorkspaceIdAndUserIdAndPeerId(UUID workspaceId, UUID userId, UUID peerId);
}

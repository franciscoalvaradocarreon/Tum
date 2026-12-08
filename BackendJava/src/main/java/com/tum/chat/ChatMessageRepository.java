package com.tum.chat;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;

import java.util.List;
import java.util.UUID;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, UUID> {

    @Query("""
            select m from ChatMessage m
            where m.workspace.id = :workspaceId and m.recipient is null and m.deletedAt is null
            order by m.createdAt asc
            """)
    List<ChatMessage> general(@Param("workspaceId") UUID workspaceId);

    @Query("""
            select m from ChatMessage m
            where m.workspace.id = :workspaceId and m.deletedAt is null
              and ((m.sender.id = :first and m.recipient.id = :second)
                or (m.sender.id = :second and m.recipient.id = :first))
            order by m.createdAt asc
            """)
    List<ChatMessage> direct(
            @Param("workspaceId") UUID workspaceId,
            @Param("first") UUID first,
            @Param("second") UUID second
    );
    List<ChatMessage> findAllByCreatedAtBeforeAndDeletedAtIsNull(Instant cutoff);
    List<ChatMessage> findAllByDeletedAtBefore(Instant cutoff);
    @Query("""
            select count(m) from ChatMessage m
            where m.workspace.id = :workspaceId and m.recipient is null
              and m.sender.id <> :userId and m.deletedAt is null and m.createdAt > :since
            """)
    long countGeneralUnread(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId, @Param("since") Instant since);

    @Query("""
            select count(m) from ChatMessage m
            where m.workspace.id = :workspaceId and m.sender.id = :peerId
              and m.recipient.id = :userId and m.deletedAt is null and m.createdAt > :since
            """)
    long countDirectUnread(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId, @Param("peerId") UUID peerId, @Param("since") Instant since);
}

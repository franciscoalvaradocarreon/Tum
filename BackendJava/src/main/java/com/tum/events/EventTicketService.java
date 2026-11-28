package com.tum.events;

import com.tum.auth.AuthPrincipal;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class EventTicketService {

    private static final long TTL_SECONDS = 60;

    private final Map<String, Ticket> tickets = new ConcurrentHashMap<>();

    public String issue(AuthPrincipal principal) {
        String token = UUID.randomUUID().toString();
        tickets.put(token, new Ticket(principal.workspaceId(), Instant.now().plusSeconds(TTL_SECONDS)));
        return token;
    }

    public Optional<Ticket> consume(String token) {
        Ticket ticket = tickets.remove(token);
        if (ticket == null || ticket.expiresAt().isBefore(Instant.now())) {
            return Optional.empty();
        }
        return Optional.of(ticket);
    }

    public record Ticket(UUID workspaceId, Instant expiresAt) {
    }
}

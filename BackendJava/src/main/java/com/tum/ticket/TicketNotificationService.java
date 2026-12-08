package com.tum.ticket;

import com.tum.chat.ChatMessage;
import com.tum.chat.ChatMessageRepository;
import com.tum.notification.EmailService;
import com.tum.user.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class TicketNotificationService {
    private final ChatMessageRepository chatMessages;
    private final EmailService emailService;
    private final String frontendUrl;

    public TicketNotificationService(ChatMessageRepository chatMessages, EmailService emailService,
                                     @Value("${app.frontend-url:http://127.0.0.1:5180}") String frontendUrl) {
        this.chatMessages = chatMessages; this.emailService = emailService; this.frontendUrl = frontendUrl;
    }

    public void notify(Ticket ticket, User actor, String event, String message) {
        Map<UUID, User> recipients = new LinkedHashMap<>();
        if (ticket.getRequester() != null) recipients.put(ticket.getRequester().getId(), ticket.getRequester());
        if (ticket.getAssignee() != null) recipients.put(ticket.getAssignee().getId(), ticket.getAssignee());
        User sender = actor != null ? actor : ticket.getRequester();
        for (User recipient : recipients.values()) {
            if (actor != null && recipient.getId().equals(actor.getId())) continue;
            if (sender != null && !recipient.getId().equals(sender.getId())) {
                ChatMessage chat = new ChatMessage();
                chat.setWorkspace(ticket.getWorkspace());
                chat.setSender(sender);
                chat.setRecipient(recipient);
                chat.setBody(message);
                chat.setCreatedAt(Instant.now());
                chatMessages.save(chat);
            }
            emailService.send(recipient.getEmail(), "Tum: " + event + " " + ticket.getKey(),
                    "Hola " + recipient.getName() + ",\n\n" + message + "\n\n"
                            + "Ticket: " + ticket.getKey() + " · " + ticket.getTitle() + "\n"
                            + "Estado: " + ticket.getStatus().name() + "\n"
                            + "Prioridad: " + ticket.getPriority().name() + "\n\n"
                            + "Abrir Tum: " + frontendUrl);
        }
    }
}

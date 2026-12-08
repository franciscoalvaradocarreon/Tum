package com.tum.ticket;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class TicketSlaService {
    private final TicketRepository tickets;
    private final TicketNotificationService notifications;

    public TicketSlaService(TicketRepository tickets, TicketNotificationService notifications) {
        this.tickets = tickets; this.notifications = notifications;
    }

    @Scheduled(fixedDelay = 900000, initialDelay = 60000)
    @Transactional
    public void checkOverdue() {
        for (Ticket ticket : tickets.findAllByResolvedAtIsNullAndDueAtBeforeAndSlaNotifiedAtIsNull(Instant.now())) {
            ticket.setSlaNotifiedAt(Instant.now());
            notifications.notify(ticket, null, "SLA vencido",
                    "El SLA del ticket " + ticket.getKey() + " venció. Prioridad: " + ticket.getPriority().name());
        }
    }
}

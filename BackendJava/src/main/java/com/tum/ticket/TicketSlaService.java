package com.tum.ticket;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class TicketSlaService {
    private final TicketRepository tickets;
    private final TicketNotificationService notifications;
    private final TicketSlaCalculator sla;

    public TicketSlaService(TicketRepository tickets, TicketNotificationService notifications, TicketSlaCalculator sla) {
        this.tickets = tickets; this.notifications = notifications; this.sla = sla;
    }

    @Scheduled(fixedDelay = 900000, initialDelay = 60000)
    @Transactional
    public void checkOverdue() {
        Instant now = Instant.now();
        for (Ticket ticket : tickets.findAllByResolvedAtIsNullAndSlaPausedAtIsNull()) {
            if (ticket.getDueAt().isBefore(now) && ticket.getSlaNotifiedAt() == null) {
                ticket.setSlaNotifiedAt(now);
                notifications.notify(ticket, null, "SLA vencido",
                        "El SLA del ticket " + ticket.getKey() + " venció. Prioridad: " + ticket.getPriority().name());
            } else if (ticket.getSlaWarningAt() == null
                    && sla.warningAt(ticket.getDueAt(), ticket.getSlaMinutes()).isBefore(now)) {
                ticket.setSlaWarningAt(now);
                notifications.notify(ticket, null, "SLA por vencer",
                        "Al ticket " + ticket.getKey() + " le queda el 20% de su SLA. Prioridad: " + ticket.getPriority().name());
            }
        }
    }
}

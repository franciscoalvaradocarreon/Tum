package com.tum.events;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventTicketService ticketService;
    private final WorkspaceEventsService eventsService;

    public EventController(EventTicketService ticketService, WorkspaceEventsService eventsService) {
        this.ticketService = ticketService;
        this.eventsService = eventsService;
    }

    @PostMapping("/ticket")
    public Map<String, String> ticket(@AuthenticationPrincipal AuthPrincipal principal) {
        return Map.of("ticket", ticketService.issue(principal));
    }

    @GetMapping(produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events(@RequestParam("ticket") String ticket) {
        var ticketData = ticketService.consume(ticket)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "El ticket de eventos no es válido."));
        return eventsService.subscribe(ticketData.workspaceId());
    }
}

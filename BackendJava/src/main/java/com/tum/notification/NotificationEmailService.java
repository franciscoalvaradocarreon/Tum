package com.tum.notification;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class NotificationEmailService {

    private final EmailService emailService;
    private final String frontendUrl;

    public NotificationEmailService(
            EmailService emailService,
            @Value("${app.frontend-url:http://127.0.0.1:5180}") String frontendUrl
    ) {
        this.emailService = emailService;
        this.frontendUrl = frontendUrl;
    }

    @Async
    public void send(
            String to,
            String recipientName,
            String actorName,
            String projectKey,
            String projectName,
            String issueKey,
            String issueTitle,
            String type,
            String message
    ) {
        String subject = switch (type) {
            case "assigned" -> "Tum: te asignaron " + issueKey;
            case "mention" -> "Tum: te mencionaron en " + issueKey;
            case "comment" -> "Tum: nuevo comentario en " + issueKey;
            case "status" -> "Tum: " + issueKey + " cambió de estado";
            default -> "Tum: novedad en " + issueKey;
        };
        String body = "Hola " + recipientName + ",\n\n"
                + message + "\n\n"
                + "Proyecto: " + projectKey + " · " + projectName + "\n"
                + "Tarea: " + issueKey + " · " + issueTitle + "\n\n"
                + "Abrir Tum: " + frontendUrl + "\n\n"
                + "Puedes desactivar estas alertas en Tum, Preferencias de correo.";
        emailService.send(to, subject, body);
    }
}

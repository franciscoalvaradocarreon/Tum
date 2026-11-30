package com.tum.notification;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class NotificationEmailServiceTest {

    @Mock
    private EmailService emailService;

    @Test
    void buildsAnEmailWithIssueProjectAndPreferencesLink() {
        NotificationEmailService service = new NotificationEmailService(emailService, "https://tum.example");
        service.send(
                "ana@example.com",
                "Ana",
                "Lucía",
                "ATL",
                "Atlas",
                "ATL-42",
                "Cierre de mes",
                "assigned",
                "Lucía te asignó ATL-42 · Cierre de mes"
        );

        ArgumentCaptor<String> subject = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(emailService).send(
                org.mockito.ArgumentMatchers.eq("ana@example.com"),
                subject.capture(),
                body.capture()
        );
        assertThat(subject.getValue()).isEqualTo("Tum: te asignaron ATL-42");
        assertThat(body.getValue())
                .contains("Hola Ana")
                .contains("Lucía te asignó ATL-42")
                .contains("Proyecto: ATL · Atlas")
                .contains("Tarea: ATL-42 · Cierre de mes")
                .contains("https://tum.example")
                .contains("Preferencias de correo");
    }
}

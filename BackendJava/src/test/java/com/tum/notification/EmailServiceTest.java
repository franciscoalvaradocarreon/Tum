package com.tum.notification;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmailServiceTest {

    @Mock
    private JavaMailSender mailSender;

    @Mock
    private ObjectProvider<JavaMailSender> provider;

    @Test
    void sendsSubjectRecipientAndBodyThroughTheConfiguredSmtp() {
        when(provider.getIfAvailable()).thenReturn(mailSender);
        EmailService service = new EmailService(provider, "no-reply@tum.app");

        service.send("escuela@example.com", "Invitación a Tum", "Abre este enlace: https://tum.example");

        ArgumentCaptor<SimpleMailMessage> captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(captor.capture());
        SimpleMailMessage message = captor.getValue();
        assertThat(message.getFrom()).isEqualTo("no-reply@tum.app");
        assertThat(message.getTo()).containsExactly("escuela@example.com");
        assertThat(message.getSubject()).isEqualTo("Invitación a Tum");
        assertThat(message.getText()).contains("https://tum.example");
    }

    @Test
    void doesNotFailWhenSmtpIsNotConfigured() {
        EmailService service = new EmailService(provider, "no-reply@tum.app");

        assertThatCode(() -> service.send("escuela@example.com", "Prueba", "Sin SMTP"))
                .doesNotThrowAnyException();
        verify(mailSender, never()).send(org.mockito.ArgumentMatchers.any(SimpleMailMessage.class));
    }
}

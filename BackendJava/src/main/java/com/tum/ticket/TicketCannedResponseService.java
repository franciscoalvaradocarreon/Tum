package com.tum.ticket;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class TicketCannedResponseService {
    public record ResponseDto(UUID id, String title, String body) {}
    public record ResponseRequest(String title, String body) {}
    private final TicketCannedResponseRepository responses;
    private final WorkspaceRepository workspaces;
    public TicketCannedResponseService(TicketCannedResponseRepository responses, WorkspaceRepository workspaces) {
        this.responses = responses; this.workspaces = workspaces;
    }

    @Transactional(readOnly = true)
    public List<ResponseDto> list(AuthPrincipal principal) {
        return responses.findAllByWorkspaceIdOrderByTitleAsc(principal.workspaceId())
                .stream().map(item -> new ResponseDto(item.getId(), item.getTitle(), item.getBody())).toList();
    }

    @Transactional
    public ResponseDto create(AuthPrincipal principal, ResponseRequest request) {
        if (request.title() == null || request.title().isBlank() || request.body() == null || request.body().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El título y el texto son obligatorios.");
        }
        TicketCannedResponse response = new TicketCannedResponse();
        response.setWorkspace(workspaces.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El espacio no existe.")));
        response.setTitle(request.title().trim()); response.setBody(request.body().trim()); response.setCreatedAt(Instant.now());
        TicketCannedResponse saved = responses.save(response);
        return new ResponseDto(saved.getId(), saved.getTitle(), saved.getBody());
    }

    @Transactional
    public void delete(AuthPrincipal principal, UUID id) {
        TicketCannedResponse response = responses.findByIdAndWorkspaceId(id, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La respuesta no existe."));
        responses.delete(response);
    }
}

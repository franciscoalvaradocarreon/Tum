package com.tum.crm;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/crm/service-tokens")
public class CrmServiceTokenController {

    private final CrmServiceTokenService service;

    public CrmServiceTokenController(CrmServiceTokenService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<CrmServiceTokenDtos.ServiceTokenDto>> list(
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.list(principal));
    }

    @PostMapping
    public ResponseEntity<CrmServiceTokenDtos.CreatedServiceTokenDto> create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody CrmServiceTokenDtos.CreateServiceTokenRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noStore())
                .body(service.create(principal, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<CrmServiceTokenDtos.ServiceTokenDto> revoke(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.revoke(principal, id));
    }
}

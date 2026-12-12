package com.univent.registration;

import com.univent.common.page.PageResponse;
import com.univent.common.page.PageableFactory;
import com.univent.registration.dto.RegistrationDtos;
import com.univent.security.UserPrincipal;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class RegistrationController {

    private static final Set<String> SORTABLE = Set.of("registeredAt", "status");

    private final RegistrationService registrationService;

    public RegistrationController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    @PostMapping("/events/{eventId}/registrations")
    public ResponseEntity<RegistrationDtos.RegistrationDetail> register(@PathVariable UUID eventId,
                                                                       @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(registrationService.register(eventId, principal));
    }

    @DeleteMapping("/registrations/{registrationId}")
    public RegistrationDtos.RegistrationDetail cancel(@PathVariable UUID registrationId,
                                                      @AuthenticationPrincipal UserPrincipal principal) {
        return registrationService.cancel(registrationId, principal);
    }

    @GetMapping("/registrations/{registrationId}")
    public RegistrationDtos.RegistrationDetail detail(@PathVariable UUID registrationId,
                                                      @AuthenticationPrincipal UserPrincipal principal) {
        return registrationService.detail(registrationId, principal);
    }

    @GetMapping("/me/registrations")
    public PageResponse<RegistrationDtos.RegistrationDetail> mine(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal UserPrincipal principal) {
        Pageable pageable = PageableFactory.of(page, size, "registeredAt,desc", SORTABLE,
                Sort.by("registeredAt").descending());
        return registrationService.mine(principal, status, pageable);
    }

    @GetMapping("/events/{eventId}/registrations")
    public PageResponse<RegistrationDtos.Participant> participants(
            @PathVariable UUID eventId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean attended,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal UserPrincipal principal) {
        Pageable pageable = PageableFactory.of(page, size, "registeredAt,asc", SORTABLE,
                Sort.by("registeredAt").ascending());
        return registrationService.participants(eventId, q, attended, pageable, principal);
    }
}

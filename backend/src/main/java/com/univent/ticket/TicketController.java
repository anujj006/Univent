package com.univent.ticket;

import com.univent.security.UserPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/registrations")
public class TicketController {

    private final TicketService ticketService;

    public TicketController(TicketService ticketService) {
        this.ticketService = ticketService;
    }

    @GetMapping("/{registrationId}/ticket")
    public TicketService.Ticket ticket(@PathVariable UUID registrationId,
                                       @AuthenticationPrincipal UserPrincipal principal) {
        return ticketService.issue(registrationId, principal);
    }
}

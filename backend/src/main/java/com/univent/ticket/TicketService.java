package com.univent.ticket;

import com.univent.club.ClubMemberRepository;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.common.text.JsonFields;
import com.univent.event.Event;
import com.univent.event.EventRepository;
import com.univent.registration.Registration;
import com.univent.registration.RegistrationRepository;
import com.univent.registration.RegistrationStatus;
import com.univent.security.HmacTokenCodec;
import com.univent.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
public class TicketService {

    private final byte[] secret;
    private final Duration grace;
    private final RegistrationRepository registrationRepository;
    private final EventRepository eventRepository;
    private final ClubMemberRepository clubMemberRepository;

    public TicketService(@Value("${app.ticket.secret}") String secret,
                         @Value("${app.ticket.grace}") Duration grace,
                         RegistrationRepository registrationRepository, EventRepository eventRepository,
                         ClubMemberRepository clubMemberRepository) {
        if (secret == null || secret.length() < 32) {
            throw new IllegalStateException("TICKET_SECRET must be set and at least 32 characters long.");
        }
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
        this.grace = grace;
        this.registrationRepository = registrationRepository;
        this.eventRepository = eventRepository;
        this.clubMemberRepository = clubMemberRepository;
    }

    @Transactional(readOnly = true)
    public Ticket issue(UUID registrationId, UserPrincipal principal) {
        Registration registration = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Registration not found."));
        Event event = eventRepository.findById(registration.getEventId())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Event not found."));

        boolean owner = registration.getStudentId().equals(principal.id());
        boolean manager = principal.isAdmin()
                || clubMemberRepository.existsByClubIdAndUserId(event.getClubId(), principal.id());
        if (!owner && !manager) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot view this ticket.");
        }
        if (registration.getStatus() != RegistrationStatus.CONFIRMED) {
            throw new ApiException(ErrorCode.CONFLICT, "Cancelled registrations have no ticket.");
        }
        if (event.getCancelledReason() != null && event.getStatus() == com.univent.event.EventStatus.CANCELLED) {
            throw new ApiException(ErrorCode.CONFLICT, "This event was cancelled.");
        }

        Instant expiresAt = event.getEndAt().plus(grace);
        String payload = "{\"v\":1,\"rid\":\"" + registration.getId() + "\",\"eid\":\"" + event.getId()
                + "\",\"iat\":" + Instant.now().getEpochSecond() + ",\"exp\":" + expiresAt.getEpochSecond() + "}";
        String token = HmacTokenCodec.sign(payload, secret);
        return new Ticket(token, expiresAt, event.getId(), registration.getId(), registration.shortCode());
    }

    public Claims verify(String token) {
        String payload = HmacTokenCodec.decode(token, secret, ErrorCode.INVALID_TICKET);
        String version = JsonFields.stringField(payload, "v");
        String registrationId = JsonFields.stringField(payload, "rid");
        String eventId = JsonFields.stringField(payload, "eid");
        if (!"1".equals(version) || registrationId == null || eventId == null) {
            throw new ApiException(ErrorCode.INVALID_TICKET, "Ticket payload is not valid.");
        }
        long exp;
        try {
            exp = JsonFields.longField(payload, "exp");
        } catch (RuntimeException ex) {
            throw new ApiException(ErrorCode.INVALID_TICKET, "Ticket payload is not valid.");
        }
        UUID rid;
        UUID eid;
        try {
            rid = UUID.fromString(registrationId);
            eid = UUID.fromString(eventId);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(ErrorCode.INVALID_TICKET, "Ticket payload is not valid.");
        }
        if (Instant.now().getEpochSecond() > exp) {
            throw new ApiException(ErrorCode.TICKET_EXPIRED, "Ticket expired.");
        }
        return new Claims(rid, eid, Instant.ofEpochSecond(exp));
    }

    public record Ticket(String token, Instant expiresAt, UUID eventId, UUID registrationId, String shortCode) {
    }

    public record Claims(UUID registrationId, UUID eventId, Instant expiresAt) {
    }
}

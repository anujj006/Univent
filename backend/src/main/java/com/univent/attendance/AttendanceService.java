package com.univent.attendance;

import com.univent.attendance.dto.AttendanceDtos;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.common.page.PageResponse;
import com.univent.event.Event;
import com.univent.event.EventStatus;
import com.univent.registration.Registration;
import com.univent.registration.RegistrationRepository;
import com.univent.registration.RegistrationStatus;
import com.univent.registration.dto.RegistrationDtos;
import com.univent.registration.RegistrationService;
import com.univent.security.ClubAccessService;
import com.univent.security.UserPrincipal;
import com.univent.ticket.TicketService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class AttendanceService {

    private final AttendanceRepository attendanceRepository;
    private final RegistrationRepository registrationRepository;
    private final RegistrationService registrationService;
    private final TicketService ticketService;
    private final ClubAccessService clubAccessService;
    private final Duration openBefore;
    private final Duration closeAfter;

    public AttendanceService(AttendanceRepository attendanceRepository, RegistrationRepository registrationRepository,
                             RegistrationService registrationService, TicketService ticketService,
                             ClubAccessService clubAccessService,
                             @Value("${app.checkin.open-before}") Duration openBefore,
                             @Value("${app.checkin.close-after}") Duration closeAfter) {
        this.attendanceRepository = attendanceRepository;
        this.registrationRepository = registrationRepository;
        this.registrationService = registrationService;
        this.ticketService = ticketService;
        this.clubAccessService = clubAccessService;
        this.openBefore = openBefore;
        this.closeAfter = closeAfter;
    }

    @Transactional
    public CheckInResponse checkIn(UUID eventId, AttendanceDtos.CheckInRequest request, UserPrincipal principal) {
        Event event = clubAccessService.requireEventManager(eventId, principal);
        if (event.getStatus() != EventStatus.PUBLISHED && event.getStatus() != EventStatus.COMPLETED) {
            throw new ApiException(ErrorCode.INVALID_TICKET, "This event is not open for check-in.");
        }
        Instant now = Instant.now();
        Instant opensAt = event.getStartAt().minus(openBefore);
        Instant closesAt = event.getEndAt().plus(closeAfter);
        if (now.isBefore(opensAt) || now.isAfter(closesAt)) {
            throw new ApiException(ErrorCode.CONFLICT, "Check-in is not open for this event right now.");
        }

        boolean hasToken = request.token() != null && !request.token().isBlank();
        boolean hasCode = request.code() != null && !request.code().isBlank();
        if (!hasToken && !hasCode) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Send a ticket token or a short code.");
        }

        Registration registration;
        String method;
        if (hasToken) {
            TicketService.Claims claims = ticketService.verify(request.token().trim());
            if (!claims.eventId().equals(eventId)) {
                throw new ApiException(ErrorCode.INVALID_TICKET, "This ticket belongs to another event.");
            }
            registration = registrationRepository.findById(claims.registrationId())
                    .orElseThrow(() -> new ApiException(ErrorCode.INVALID_TICKET, "Ticket does not match a registration."));
            method = "QR";
        } else {
            List<Registration> matches = registrationRepository.findByShortCode(eventId,
                    request.code().trim().toUpperCase());
            if (matches.size() != 1) {
                throw new ApiException(ErrorCode.INVALID_TICKET, "No single registration matches this code.");
            }
            registration = matches.get(0);
            method = "MANUAL";
        }

        if (!registration.getEventId().equals(eventId)) {
            throw new ApiException(ErrorCode.INVALID_TICKET, "This ticket belongs to another event.");
        }
        if (registration.getStatus() != RegistrationStatus.CONFIRMED) {
            throw new ApiException(ErrorCode.INVALID_TICKET, "This registration is cancelled.");
        }
        if (attendanceRepository.existsByRegistrationId(registration.getId())) {
            throw new ApiException(ErrorCode.ALREADY_CHECKED_IN, "This ticket was already checked in.");
        }

        try {
            attendanceRepository.saveAndFlush(new Attendance(registration.getId(), eventId, principal.id(), method));
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(ErrorCode.ALREADY_CHECKED_IN, "This ticket was already checked in.");
        }

        return new CheckInResponse(registrationService.participant(registration), false, statsFor(event));
    }

    @Transactional(readOnly = true)
    public PageResponse<RegistrationDtos.Participant> attendance(UUID eventId, Pageable pageable,
                                                                 UserPrincipal principal) {
        clubAccessService.requireEventManager(eventId, principal);
        Page<Attendance> page = attendanceRepository.findByEventId(eventId, pageable);
        return PageResponse.of(page, record -> registrationRepository.findById(record.getRegistrationId())
                .map(registrationService::participant)
                .orElse(null));
    }

    public AttendanceDtos.AttendanceStats statsFor(Event event) {
        long registered = registrationRepository.countByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED);
        long attended = attendanceRepository.countByEventId(event.getId());
        double rate = registered == 0 ? 0.0 : Math.round((attended * 100.0 / registered)) / 100.0;
        return new AttendanceDtos.AttendanceStats(event.getCapacity(), registered, attended, rate);
    }

    @Transactional(readOnly = true)
    public AttendanceDtos.AttendanceStats stats(UUID eventId, UserPrincipal principal) {
        Event event = clubAccessService.requireEventManager(eventId, principal);
        return statsFor(event);
    }
}

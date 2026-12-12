package com.univent.registration;

import com.univent.attendance.Attendance;
import com.univent.attendance.AttendanceRepository;
import com.univent.club.Club;
import com.univent.club.ClubMemberRepository;
import com.univent.club.ClubRepository;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.common.page.PageResponse;
import com.univent.event.Event;
import com.univent.event.EventRepository;
import com.univent.event.EventStatus;
import com.univent.registration.dto.RegistrationDtos;
import com.univent.security.ClubAccessService;
import com.univent.security.UserPrincipal;
import com.univent.user.User;
import com.univent.user.UserRepository;
import com.univent.user.UserRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
public class RegistrationService {

    private final RegistrationRepository registrationRepository;
    private final EventRepository eventRepository;
    private final ClubRepository clubRepository;
    private final UserRepository userRepository;
    private final AttendanceRepository attendanceRepository;
    private final ClubMemberRepository clubMemberRepository;
    private final ClubAccessService clubAccessService;

    public RegistrationService(RegistrationRepository registrationRepository, EventRepository eventRepository,
                               ClubRepository clubRepository, UserRepository userRepository,
                               AttendanceRepository attendanceRepository, ClubMemberRepository clubMemberRepository,
                               ClubAccessService clubAccessService) {
        this.registrationRepository = registrationRepository;
        this.eventRepository = eventRepository;
        this.clubRepository = clubRepository;
        this.userRepository = userRepository;
        this.attendanceRepository = attendanceRepository;
        this.clubMemberRepository = clubMemberRepository;
        this.clubAccessService = clubAccessService;
    }

    @Transactional
    public RegistrationDtos.RegistrationDetail register(UUID eventId, UserPrincipal principal) {
        User student = userRepository.findById(principal.id())
                .orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED, "Account is not available."));
        if (student.getRole() == UserRole.ADMIN) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Admin accounts cannot register for events.");
        }

        int reserved = eventRepository.reserveSeat(eventId);
        if (reserved == 0) {
            Event event = eventRepository.findById(eventId)
                    .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Event not found."));
            throw explainUnavailable(event);
        }

        Registration registration = new Registration(eventId, principal.id());
        try {
            registrationRepository.saveAndFlush(registration);
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            // The transaction rolls back, so the reserved seat returns.
            throw new ApiException(ErrorCode.ALREADY_REGISTERED, "You are already registered for this event.");
        }
        return detail(registration);
    }

    @Transactional
    public RegistrationDtos.RegistrationDetail cancel(UUID registrationId, UserPrincipal principal) {
        Registration registration = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Registration not found."));
        if (!registration.getStudentId().equals(principal.id())) {
            throw new ApiException(ErrorCode.FORBIDDEN, "This is not your registration.");
        }
        Event event = eventRepository.findById(registration.getEventId())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Event not found."));

        if (registration.getStatus() == RegistrationStatus.CANCELLED) {
            return detail(registration);
        }
        if (!Instant.now().isBefore(event.getStartAt())) {
            throw new ApiException(ErrorCode.CANCELLATION_CLOSED, "The event has already started.");
        }
        registration.cancel();
        registrationRepository.save(registration);
        eventRepository.releaseSeat(event.getId());
        return detail(registration);
    }

    @Transactional(readOnly = true)
    public PageResponse<RegistrationDtos.RegistrationDetail> mine(UserPrincipal principal, String filter,
                                                                   Pageable pageable) {
        Instant now = Instant.now();
        Page<Registration> page;
        if ("cancelled".equalsIgnoreCase(filter)) {
            page = registrationRepository.findByStudentIdAndStatusOrderByRegisteredAtDesc(
                    principal.id(), RegistrationStatus.CANCELLED, pageable);
        } else if ("past".equalsIgnoreCase(filter)) {
            page = registrationRepository.findMine(principal.id(), RegistrationStatus.CONFIRMED, false, now, pageable);
        } else {
            page = registrationRepository.findMine(principal.id(), RegistrationStatus.CONFIRMED, true, now, pageable);
        }
        return PageResponse.of(page, this::detail);
    }

    @Transactional(readOnly = true)
    public RegistrationDtos.RegistrationDetail detail(UUID registrationId, UserPrincipal principal) {
        Registration registration = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Registration not found."));
        Event event = eventRepository.findById(registration.getEventId())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Event not found."));
        boolean owner = registration.getStudentId().equals(principal.id());
        boolean manager = principal.isAdmin()
                || clubMemberRepository.existsByClubIdAndUserId(event.getClubId(), principal.id());
        if (!owner && !manager) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot view this registration.");
        }
        return detail(registration);
    }

    @Transactional(readOnly = true)
    public PageResponse<RegistrationDtos.Participant> participants(UUID eventId, String q, Boolean attended,
                                                                   Pageable pageable, UserPrincipal principal) {
        Event event = clubAccessService.requireEventManager(eventId, principal);
        String query = q == null || q.isBlank() ? "" : q.trim();
        Page<Registration> page;
        if (attended == null) {
            page = registrationRepository.findParticipants(event.getId(), query, pageable);
        } else if (attended) {
            page = registrationRepository.findParticipantsAttended(event.getId(), query, pageable);
        } else {
            page = registrationRepository.findParticipantsNotAttended(event.getId(), query, pageable);
        }
        return PageResponse.of(page, this::participant);
    }

    @Transactional(readOnly = true)
    public Optional<UUID> findActiveRegistrationId(UUID eventId, UUID studentId) {
        return registrationRepository.findByEventIdAndStudentIdAndStatus(eventId, studentId,
                RegistrationStatus.CONFIRMED).map(Registration::getId);
    }

    @Transactional(readOnly = true)
    public RegistrationDtos.RegistrationDetail detail(Registration registration) {
        Event event = eventRepository.findById(registration.getEventId())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Event not found."));
        Club club = clubRepository.findById(event.getClubId()).orElse(null);
        Attendance attendance = attendanceRepository.findByRegistrationId(registration.getId()).orElse(null);
        var ref = new RegistrationDtos.EventRef(event.getId(), event.getTitle(), event.getStartAt(), event.getEndAt(),
                event.getLocation(), club == null ? null : club.getName());
        return new RegistrationDtos.RegistrationDetail(registration.getId(), registration.shortCode(), ref,
                registration.getStatus(), registration.getRegisteredAt(), registration.getCancelledAt(),
                attendance != null, attendance == null ? null : attendance.getCheckedInAt());
    }

    @Transactional(readOnly = true)
    public RegistrationDtos.Participant participant(Registration registration) {
        User student = userRepository.findById(registration.getStudentId()).orElse(null);
        Attendance attendance = attendanceRepository.findByRegistrationId(registration.getId()).orElse(null);
        var summary = student == null ? null
                : new RegistrationDtos.StudentSummary(student.getId(), student.getFullName(),
                        student.getStudentNumber());
        return new RegistrationDtos.Participant(registration.getId(), summary, registration.getRegisteredAt(),
                attendance != null, attendance == null ? null : attendance.getCheckedInAt());
    }

    private ApiException explainUnavailable(Event event) {
        if (event.getStatus() != EventStatus.PUBLISHED) {
            return new ApiException(ErrorCode.EVENT_NOT_PUBLISHED, "This event is not open for registration.");
        }
        Instant now = Instant.now();
        if (now.isBefore(event.getRegistrationOpenAt()) || !now.isBefore(event.getRegistrationCloseAt())
                || !now.isBefore(event.getStartAt())) {
            return new ApiException(ErrorCode.REGISTRATION_CLOSED, "Registration is closed for this event.");
        }
        if (event.getConfirmedCount() >= event.getCapacity()) {
            return new ApiException(ErrorCode.EVENT_FULL, "No seats left for this event.");
        }
        return new ApiException(ErrorCode.CONFLICT, "Registration did not complete. Try again.");
    }
}

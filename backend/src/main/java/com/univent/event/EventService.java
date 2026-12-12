package com.univent.event;

import com.univent.club.Club;
import com.univent.club.ClubMemberRepository;
import com.univent.club.ClubRepository;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.common.page.PageResponse;
import com.univent.common.text.Slugs;
import com.univent.event.dto.EventDtos;
import com.univent.registration.RegistrationService;
import com.univent.security.ClubAccessService;
import com.univent.security.UserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final ClubRepository clubRepository;
    private final ClubMemberRepository clubMemberRepository;
    private final ClubAccessService clubAccessService;
    private final RegistrationService registrationService;

    public EventService(EventRepository eventRepository, ClubRepository clubRepository,
                        ClubMemberRepository clubMemberRepository, ClubAccessService clubAccessService,
                        RegistrationService registrationService) {
        this.eventRepository = eventRepository;
        this.clubRepository = clubRepository;
        this.clubMemberRepository = clubMemberRepository;
        this.clubAccessService = clubAccessService;
        this.registrationService = registrationService;
    }

    @Transactional(readOnly = true)
    public PageResponse<EventDtos.EventSummary> publicList(String q, UUID clubId, Instant from, Instant to,
                                                           Pageable pageable) {
        String query = q == null || q.isBlank() ? null : q.trim();
        org.springframework.data.jpa.domain.Specification<Event> spec = (root, cq, cb) -> {
            var predicates = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
            predicates.add(cb.equal(root.get("status"), EventStatus.PUBLISHED));
            if (query != null) {
                predicates.add(cb.like(cb.lower(root.get("title")), "%" + query.toLowerCase() + "%"));
            }
            if (clubId != null) {
                predicates.add(cb.equal(root.get("clubId"), clubId));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("startAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("startAt"), to));
            }
            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
        Page<Event> page = eventRepository.findAll(spec, pageable);
        Map<UUID, Club> clubs = clubsOf(page);
        return PageResponse.of(page, event -> EventMapper.summary(event, clubs.get(event.getClubId())));
    }

    @Transactional(readOnly = true)
    public EventDtos.EventDetail detail(UUID eventId, UserPrincipal principal) {
        Event event = requireEvent(eventId);
        Club club = requireClub(event.getClubId());
        boolean visible = event.getStatus() == EventStatus.PUBLISHED
                || event.getStatus() == EventStatus.CANCELLED
                || canManage(club.getId(), principal);
        if (!visible) {
            throw new ApiException(ErrorCode.NOT_FOUND, "Event not found.");
        }
        UUID mine = principal == null ? null
                : registrationService.findActiveRegistrationId(eventId, principal.id()).orElse(null);
        return EventMapper.detail(event, club, mine);
    }

    @Transactional
    public EventDtos.EventDetail create(UUID clubId, EventDtos.Create request, UserPrincipal principal) {
        clubAccessService.requireClubsMember(clubId, principal);
        Club club = requireClub(clubId);
        validateTimes(request.startAt(), request.endAt(), request.registrationCloseAt());

        String slug = Slugs.slugify(request.title());
        if (eventRepository.existsByClubIdAndSlug(clubId, slug)) {
            slug = Slugs.uniqueSuffix(slug, UUID.randomUUID().toString().substring(0, 6));
        }
        Event event = new Event(clubId, request.title().trim(), slug, principal.id());
        event.setDescription(request.description());
        event.setLocation(request.location().trim());
        event.setImageUrl(request.imageUrl());
        event.setStartAt(request.startAt());
        event.setEndAt(request.endAt());
        if (request.registrationOpenAt() != null) {
            event.setRegistrationOpenAt(request.registrationOpenAt());
        }
        event.setRegistrationCloseAt(request.registrationCloseAt());
        event.setCapacity(request.capacity());
        eventRepository.save(event);
        return EventMapper.detail(event, club, null);
    }

    @Transactional
    public EventDtos.EventDetail update(UUID eventId, EventDtos.Update request, UserPrincipal principal) {
        Event event = clubAccessService.requireEventManager(eventId, principal);
        Club club = requireClub(event.getClubId());

        if (request.title() != null) {
            if (request.title().isBlank()) {
                throw new ApiException(ErrorCode.VALIDATION_FAILED, "Title cannot be empty.");
            }
            event.setTitle(request.title().trim());
        }
        if (request.description() != null) {
            event.setDescription(request.description());
        }
        if (request.location() != null) {
            if (request.location().isBlank()) {
                throw new ApiException(ErrorCode.VALIDATION_FAILED, "Location cannot be empty.");
            }
            event.setLocation(request.location().trim());
        }
        if (request.imageUrl() != null) {
            event.setImageUrl(request.imageUrl());
        }
        Instant startAt = request.startAt() == null ? event.getStartAt() : request.startAt();
        Instant endAt = request.endAt() == null ? event.getEndAt() : request.endAt();
        Instant closeAt = request.registrationCloseAt() == null ? event.getRegistrationCloseAt()
                : request.registrationCloseAt();
        if (request.startAt() != null || request.endAt() != null || request.registrationCloseAt() != null) {
            validateTimes(startAt, endAt, closeAt);
        }
        event.setStartAt(startAt);
        event.setEndAt(endAt);
        event.setRegistrationCloseAt(closeAt);

        if (request.capacity() != null) {
            if (request.capacity() < event.getConfirmedCount()) {
                throw new ApiException(ErrorCode.CAPACITY_BELOW_REGISTERED,
                        "Capacity cannot be lower than the number of registered students.");
            }
            event.setCapacity(request.capacity());
        }
        eventRepository.save(event);
        return EventMapper.detail(event, club, null);
    }

    @Transactional
    public EventDtos.EventDetail publish(UUID eventId, UserPrincipal principal) {
        Event event = clubAccessService.requireEventManager(eventId, principal);
        if (event.getStatus() != EventStatus.DRAFT) {
            throw new ApiException(ErrorCode.CONFLICT, "Only a draft event can be published.");
        }
        if (!event.getStartAt().isAfter(Instant.now())) {
            throw new ApiException(ErrorCode.CONFLICT, "Event start time must be in the future.");
        }
        event.setStatus(EventStatus.PUBLISHED);
        eventRepository.save(event);
        return EventMapper.detail(event, requireClub(event.getClubId()), null);
    }

    @Transactional
    public EventDtos.EventDetail cancel(UUID eventId, EventDtos.Cancel request, UserPrincipal principal) {
        Event event = clubAccessService.requireEventManager(eventId, principal);
        if (event.getStatus() == EventStatus.CANCELLED) {
            throw new ApiException(ErrorCode.CONFLICT, "Event is already cancelled.");
        }
        if (event.getStatus() == EventStatus.COMPLETED) {
            throw new ApiException(ErrorCode.CONFLICT, "A completed event cannot be cancelled.");
        }
        event.setStatus(EventStatus.CANCELLED);
        event.setCancelledReason(request == null ? null : request.reason());
        eventRepository.save(event);
        return EventMapper.detail(event, requireClub(event.getClubId()), null);
    }

    @Transactional
    public EventDtos.EventDetail complete(UUID eventId, UserPrincipal principal) {
        Event event = clubAccessService.requireEventManager(eventId, principal);
        if (event.getStatus() != EventStatus.PUBLISHED) {
            throw new ApiException(ErrorCode.CONFLICT, "Only a published event can be completed.");
        }
        event.setStatus(EventStatus.COMPLETED);
        eventRepository.save(event);
        return EventMapper.detail(event, requireClub(event.getClubId()), null);
    }

    @Transactional(readOnly = true)
    public PageResponse<EventDtos.EventDetail> clubEvents(UUID clubId, EventStatus status, Pageable pageable,
                                                          UserPrincipal principal) {
        clubAccessService.requireClubsMember(clubId, principal);
        requireClub(clubId);
        Page<Event> page = status == null
                ? eventRepository.findByClubId(clubId, pageable)
                : eventRepository.findByClubIdAndStatus(clubId, status, pageable);
        Map<UUID, Club> clubs = clubsOf(page);
        return PageResponse.of(page, event -> EventMapper.detail(event, clubs.get(event.getClubId()), null));
    }

    @Transactional(readOnly = true)
    public PageResponse<EventDtos.EventDetail> adminList(EventStatus status, UUID clubId, Pageable pageable) {
        Page<Event> page;
        if (clubId != null) {
            page = status == null ? eventRepository.findByClubId(clubId, pageable)
                    : eventRepository.findByClubIdAndStatus(clubId, status, pageable);
        } else {
            page = status == null ? eventRepository.findAll(pageable)
                    : eventRepository.findByStatus(status, pageable);
        }
        Map<UUID, Club> clubs = clubsOf(page);
        return PageResponse.of(page, event -> EventMapper.detail(event, clubs.get(event.getClubId()), null));
    }

    public Event requireEvent(UUID eventId) {
        return eventRepository.findById(eventId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Event not found."));
    }

    private Club requireClub(UUID clubId) {
        return clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Club not found."));
    }

    private boolean canManage(UUID clubId, UserPrincipal principal) {
        return principal != null
                && (principal.isAdmin() || clubMemberRepository.existsByClubIdAndUserId(clubId, principal.id()));
    }

    private Map<UUID, Club> clubsOf(Page<Event> page) {
        Map<UUID, Club> clubs = new HashMap<>();
        var ids = page.getContent().stream().map(Event::getClubId).distinct().toList();
        clubRepository.findAllById(ids).forEach(club -> clubs.put(club.getId(), club));
        return clubs;
    }

    private void validateTimes(Instant startAt, Instant endAt, Instant registrationCloseAt) {
        if (!endAt.isAfter(startAt)) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Event end time must be after the start time.");
        }
        if (registrationCloseAt.isAfter(startAt)) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED,
                    "Registration must close at or before the event start time.");
        }
        Objects.requireNonNull(startAt);
    }
}

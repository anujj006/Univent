package com.univent.security;

import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.club.ClubMemberRepository;
import com.univent.event.Event;
import com.univent.event.EventRepository;
import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * Club-level authorization. Rights are read from the database on every call,
 * so removing an organizer takes effect on their next request.
 */
@Service
public class ClubAccessService {

    private final ClubMemberRepository clubMemberRepository;
    private final EventRepository eventRepository;

    public ClubAccessService(ClubMemberRepository clubMemberRepository, EventRepository eventRepository) {
        this.clubMemberRepository = clubMemberRepository;
        this.eventRepository = eventRepository;
    }

    public void requireClubsMember(UUID clubId, UserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(ErrorCode.UNAUTHENTICATED, "Log in first.");
        }
        if (principal.isAdmin()) {
            return;
        }
        if (!clubMemberRepository.existsByClubIdAndUserId(clubId, principal.id())) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You do not manage this club.");
        }
    }

    public Event requireEventManager(UUID eventId, UserPrincipal principal) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Event not found."));
        requireClubsMember(event.getClubId(), principal);
        return event;
    }
}

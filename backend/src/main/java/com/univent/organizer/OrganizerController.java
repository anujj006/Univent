package com.univent.organizer;

import com.univent.attendance.AttendanceRepository;
import com.univent.club.Club;
import com.univent.club.ClubMember;
import com.univent.club.ClubMemberRepository;
import com.univent.club.ClubRepository;
import com.univent.common.page.PageResponse;
import com.univent.common.page.PageableFactory;
import com.univent.event.Event;
import com.univent.event.EventRepository;
import com.univent.event.dto.EventDtos;
import com.univent.registration.RegistrationRepository;
import com.univent.security.UserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizer")
public class OrganizerController {

    private static final Set<String> SORTABLE = Set.of("startAt", "createdAt", "title", "status");

    private final ClubMemberRepository clubMemberRepository;
    private final ClubRepository clubRepository;
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final AttendanceRepository attendanceRepository;

    public OrganizerController(ClubMemberRepository clubMemberRepository, ClubRepository clubRepository,
                               EventRepository eventRepository, RegistrationRepository registrationRepository,
                               AttendanceRepository attendanceRepository) {
        this.clubMemberRepository = clubMemberRepository;
        this.clubRepository = clubRepository;
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.attendanceRepository = attendanceRepository;
    }

    @GetMapping("/summary")
    public List<ClubStats> summary(@AuthenticationPrincipal UserPrincipal principal) {
        List<ClubStats> result = new ArrayList<>();
        for (ClubMember membership : clubMemberRepository.findByUserId(principal.id())) {
            Club club = clubRepository.findById(membership.getClubId()).orElse(null);
            if (club == null) {
                continue;
            }
            result.add(new ClubStats(club.getId(), club.getName(),
                    eventRepository.countByClubId(club.getId()),
                    eventRepository.countByClubIdAndStartAtAfter(club.getId(), Instant.now()),
                    registrationRepository.countConfirmedByClub(club.getId()),
                    attendanceRepository.countByClub(club.getId())));
        }
        return result;
    }

    @GetMapping("/events")
    public PageResponse<EventDtos.EventWithStats> events(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @AuthenticationPrincipal UserPrincipal principal) {
        List<UUID> clubIds = clubMemberRepository.findByUserId(principal.id()).stream()
                .map(ClubMember::getClubId).toList();
        Pageable pageable = PageableFactory.of(page, size, sort, SORTABLE, Sort.by("startAt").descending());
        if (clubIds.isEmpty()) {
            return PageResponse.empty(page, size);
        }
        Page<Event> events = eventRepository.findByClubIdIn(clubIds, pageable);
        return PageResponse.of(events, event -> new EventDtos.EventWithStats(event.getId(), event.getTitle(),
                event.getStatus(), event.getStartAt(), event.getCapacity(), event.getConfirmedCount(),
                attendanceRepository.countByEventId(event.getId()), event.seatsLeft()));
    }

    public record ClubStats(UUID id, String name, long eventCount, long upcomingCount, long registeredTotal,
                            long attendedTotal) {
    }
}

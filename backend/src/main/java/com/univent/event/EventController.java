package com.univent.event;

import com.univent.common.page.PageResponse;
import com.univent.common.page.PageableFactory;
import com.univent.event.dto.EventDtos;
import com.univent.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class EventController {

    private static final Set<String> SORTABLE = Set.of("startAt", "createdAt", "title", "status");

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    @GetMapping("/events")
    public PageResponse<EventDtos.EventSummary> publicList(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID clubId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort) {
        Pageable pageable = PageableFactory.of(page, size, sort, SORTABLE, Sort.by("startAt").ascending());
        return eventService.publicList(q, clubId, from, to, pageable);
    }

    @GetMapping("/events/{eventId}")
    public EventDtos.EventDetail detail(@PathVariable UUID eventId,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return eventService.detail(eventId, principal);
    }

    @PostMapping("/clubs/{clubId}/events")
    public ResponseEntity<EventDtos.EventDetail> create(@PathVariable UUID clubId,
                                                        @Valid @RequestBody EventDtos.Create request,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(eventService.create(clubId, request, principal));
    }

    @GetMapping("/clubs/{clubId}/events")
    public PageResponse<EventDtos.EventDetail> clubEvents(
            @PathVariable UUID clubId,
            @RequestParam(required = false) EventStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @AuthenticationPrincipal UserPrincipal principal) {
        Pageable pageable = PageableFactory.of(page, size, sort, SORTABLE, Sort.by("startAt").descending());
        return eventService.clubEvents(clubId, status, pageable, principal);
    }

    @PatchMapping("/events/{eventId}")
    public EventDtos.EventDetail update(@PathVariable UUID eventId,
                                        @Valid @RequestBody EventDtos.Update request,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return eventService.update(eventId, request, principal);
    }

    @PostMapping("/events/{eventId}/publish")
    public EventDtos.EventDetail publish(@PathVariable UUID eventId,
                                         @AuthenticationPrincipal UserPrincipal principal) {
        return eventService.publish(eventId, principal);
    }

    @PostMapping("/events/{eventId}/cancel")
    public EventDtos.EventDetail cancel(@PathVariable UUID eventId,
                                        @RequestBody(required = false) EventDtos.Cancel request,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return eventService.cancel(eventId, request, principal);
    }

    @PostMapping("/events/{eventId}/complete")
    public EventDtos.EventDetail complete(@PathVariable UUID eventId,
                                          @AuthenticationPrincipal UserPrincipal principal) {
        return eventService.complete(eventId, principal);
    }
}

package com.univent.event;

import com.univent.club.Club;
import com.univent.event.dto.EventDtos;

import java.util.UUID;

public final class EventMapper {

    private EventMapper() {
    }

    public static EventDtos.ClubRef clubRef(Club club) {
        return new EventDtos.ClubRef(club.getId(), club.getName(), club.getSlug());
    }

    public static EventDtos.EventSummary summary(Event event, Club club) {
        return new EventDtos.EventSummary(event.getId(), event.getTitle(), event.getSlug(), clubRef(club),
                event.getLocation(), event.getStartAt(), event.getEndAt(), event.getImageUrl(), event.getCapacity(),
                event.seatsLeft(), event.getStatus());
    }

    public static EventDtos.EventDetail detail(Event event, Club club, UUID myRegistrationId) {
        return new EventDtos.EventDetail(event.getId(), event.getTitle(), event.getSlug(), clubRef(club),
                event.getDescription(), event.getLocation(), event.getImageUrl(), event.getStartAt(), event.getEndAt(),
                event.getRegistrationOpenAt(), event.getRegistrationCloseAt(), event.getCapacity(),
                event.getConfirmedCount(), event.seatsLeft(), event.getStatus(), event.getCancelledReason(),
                myRegistrationId);
    }
}

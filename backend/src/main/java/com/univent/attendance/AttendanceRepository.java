package com.univent.attendance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AttendanceRepository extends JpaRepository<Attendance, UUID> {

    Optional<Attendance> findByRegistrationId(UUID registrationId);

    boolean existsByRegistrationId(UUID registrationId);

    long countByEventId(UUID eventId);

    Page<Attendance> findByEventId(UUID eventId, Pageable pageable);

    @org.springframework.data.jpa.repository.Query("""
            select count(a) from Attendance a, com.univent.event.Event e
            where a.eventId = e.id and e.clubId = :clubId
            """)
    long countByClub(@org.springframework.data.repository.query.Param("clubId") UUID clubId);

    @org.springframework.data.jpa.repository.Query("""
            select count(a) from Attendance a, com.univent.event.Event e
            where a.eventId = e.id and e.clubId in :clubIds
            """)
    long countByClubs(@org.springframework.data.repository.query.Param("clubIds") java.util.Collection<UUID> clubIds);
}

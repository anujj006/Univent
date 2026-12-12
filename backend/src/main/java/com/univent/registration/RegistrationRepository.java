package com.univent.registration;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RegistrationRepository extends JpaRepository<Registration, UUID> {

    Optional<Registration> findByIdAndStudentId(UUID id, UUID studentId);

    Optional<Registration> findByEventIdAndStudentIdAndStatus(UUID eventId, UUID studentId, RegistrationStatus status);

    Page<Registration> findByStudentIdAndStatusOrderByRegisteredAtDesc(UUID studentId, RegistrationStatus status,
                                                                       Pageable pageable);

    Page<Registration> findByEventIdAndStatus(UUID eventId, RegistrationStatus status, Pageable pageable);

    long countByEventIdAndStatus(UUID eventId, RegistrationStatus status);

    long countByStatus(RegistrationStatus status);

    @Query("""
            select count(r) from Registration r, com.univent.event.Event e
            where r.eventId = e.id and e.clubId = :clubId
              and r.status = com.univent.registration.RegistrationStatus.CONFIRMED
            """)
    long countConfirmedByClub(@Param("clubId") UUID clubId);

    @Query("""
            select count(r) from Registration r, com.univent.event.Event e
            where r.eventId = e.id and e.clubId in :clubIds
              and r.status = com.univent.registration.RegistrationStatus.CONFIRMED
            """)
    long countConfirmedByClubs(@Param("clubIds") java.util.Collection<UUID> clubIds);

    @Query("""
            select r from Registration r, com.univent.event.Event e
            where r.eventId = e.id
              and r.studentId = :studentId
              and r.status = :status
              and ((:upcoming = true and e.startAt >= :now) or (:upcoming = false and e.startAt < :now))
            """)
    Page<Registration> findMine(@Param("studentId") UUID studentId, @Param("status") RegistrationStatus status,
                                @Param("upcoming") boolean upcoming, @Param("now") Instant now, Pageable pageable);

    @Query("""
            select r from Registration r, com.univent.user.User u
            where r.eventId = :eventId
              and r.studentId = u.id
              and r.status = com.univent.registration.RegistrationStatus.CONFIRMED
              and lower(u.fullName) like lower(concat('%', :q, '%'))
            """)
    Page<Registration> findParticipants(@Param("eventId") UUID eventId, @Param("q") String q, Pageable pageable);

    @Query("""
            select r from Registration r, com.univent.user.User u
            where r.eventId = :eventId
              and r.studentId = u.id
              and r.status = com.univent.registration.RegistrationStatus.CONFIRMED
              and lower(u.fullName) like lower(concat('%', :q, '%'))
              and exists (select a.id from com.univent.attendance.Attendance a where a.registrationId = r.id)
            """)
    Page<Registration> findParticipantsAttended(@Param("eventId") UUID eventId, @Param("q") String q, Pageable pageable);

    @Query("""
            select r from Registration r, com.univent.user.User u
            where r.eventId = :eventId
              and r.studentId = u.id
              and r.status = com.univent.registration.RegistrationStatus.CONFIRMED
              and lower(u.fullName) like lower(concat('%', :q, '%'))
              and not exists (select a.id from com.univent.attendance.Attendance a where a.registrationId = r.id)
            """)
    Page<Registration> findParticipantsNotAttended(@Param("eventId") UUID eventId, @Param("q") String q,
                                                   Pageable pageable);

    @Query(value = """
            select * from registrations
             where event_id = :eventId
               and upper(right(replace(id::text, '-', ''), 8)) = :code
            """, nativeQuery = true)
    List<Registration> findByShortCode(@Param("eventId") UUID eventId, @Param("code") String code);
}

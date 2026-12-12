package com.univent.event;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.UUID;

public interface EventRepository extends JpaRepository<Event, UUID>, JpaSpecificationExecutor<Event> {

    Page<Event> findByClubId(UUID clubId, Pageable pageable);

    Page<Event> findByClubIdAndStatus(UUID clubId, EventStatus status, Pageable pageable);

    Page<Event> findByStatus(EventStatus status, Pageable pageable);

    Page<Event> findByClubIdIn(java.util.Collection<UUID> clubIds, Pageable pageable);

    long countByClubId(UUID clubId);

    long countByStatus(EventStatus status);

    long countByClubIdAndStatus(UUID clubId, EventStatus status);

    long countByClubIdAndStartAtAfter(UUID clubId, Instant moment);

    long countByClubIdIn(java.util.Collection<UUID> clubIds);

    boolean existsByClubIdAndSlug(UUID clubId, String slug);

    /**
     * Atomic seat reservation. The WHERE clause takes the row lock and re-checks the counter,
     * so parallel registrations cannot pass the capacity. Returns 1 when a seat was taken.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            update events
               set confirmed_count = confirmed_count + 1,
                   updated_at = now()
             where id = :eventId
               and status = 'PUBLISHED'
               and registration_open_at <= now()
               and registration_close_at > now()
               and start_at > now()
               and confirmed_count < capacity
            """, nativeQuery = true)
    int reserveSeat(@Param("eventId") UUID eventId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            update events
               set confirmed_count = confirmed_count - 1,
                   updated_at = now()
             where id = :eventId
               and confirmed_count > 0
            """, nativeQuery = true)
    int releaseSeat(@Param("eventId") UUID eventId);
}

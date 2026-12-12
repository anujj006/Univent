package com.univent.club;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClubMemberRepository extends JpaRepository<ClubMember, UUID> {

    boolean existsByClubIdAndUserId(UUID clubId, UUID userId);

    Optional<ClubMember> findByClubIdAndUserId(UUID clubId, UUID userId);

    List<ClubMember> findByClubId(UUID clubId);

    List<ClubMember> findByUserId(UUID userId);

    void deleteByClubIdAndUserId(UUID clubId, UUID userId);
}

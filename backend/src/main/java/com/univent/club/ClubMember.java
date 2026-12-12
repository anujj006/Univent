package com.univent.club;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "club_members")
public class ClubMember {

    @Id
    private UUID id;

    @Column(name = "club_id", nullable = false)
    private UUID clubId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "member_role", nullable = false)
    private ClubMemberRole memberRole = ClubMemberRole.ORGANIZER;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected ClubMember() {
    }

    public ClubMember(UUID clubId, UUID userId, ClubMemberRole memberRole) {
        this.id = UUID.randomUUID();
        this.clubId = clubId;
        this.userId = userId;
        this.memberRole = memberRole;
    }

    @PrePersist
    void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getClubId() {
        return clubId;
    }

    public UUID getUserId() {
        return userId;
    }

    public ClubMemberRole getMemberRole() {
        return memberRole;
    }

    public void setMemberRole(ClubMemberRole memberRole) {
        this.memberRole = memberRole;
    }
}

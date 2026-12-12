package com.univent.club;

import com.univent.club.dto.ClubDetail;
import com.univent.club.dto.ClubRequests;
import com.univent.club.dto.ClubSummary;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.common.page.PageResponse;
import com.univent.common.text.Slugs;
import com.univent.event.EventRepository;
import com.univent.security.ClubAccessService;
import com.univent.security.UserPrincipal;
import com.univent.user.User;
import com.univent.user.UserRepository;
import com.univent.user.dto.UserView;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class ClubService {

    private final ClubRepository clubRepository;
    private final ClubMemberRepository clubMemberRepository;
    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final ClubAccessService clubAccessService;

    public ClubService(ClubRepository clubRepository, ClubMemberRepository clubMemberRepository,
                       UserRepository userRepository, EventRepository eventRepository,
                       ClubAccessService clubAccessService) {
        this.clubRepository = clubRepository;
        this.clubMemberRepository = clubMemberRepository;
        this.userRepository = userRepository;
        this.eventRepository = eventRepository;
        this.clubAccessService = clubAccessService;
    }

    @Transactional(readOnly = true)
    public PageResponse<ClubSummary> list(String q, ClubStatus status, Pageable pageable) {
        String query = q == null || q.isBlank() ? null : q.trim();
        org.springframework.data.jpa.domain.Specification<Club> spec = (root, cq, cb) -> {
            var predicates = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
            if (query != null) {
                predicates.add(cb.like(cb.lower(root.get("name")), "%" + query.toLowerCase() + "%"));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
        return PageResponse.of(clubRepository.findAll(spec, pageable), ClubSummary::from);
    }

    @Transactional(readOnly = true)
    public ClubDetail detail(UUID clubId) {
        Club club = requireClub(clubId);
        return ClubDetail.from(club, eventRepository.countByClubId(clubId));
    }

    @Transactional
    public ClubDetail create(ClubRequests.Create request, UserPrincipal principal) {
        requireAdmin(principal);
        String slug = request.slug() == null || request.slug().isBlank()
                ? Slugs.slugify(request.name())
                : Slugs.slugify(request.slug());
        if (clubRepository.existsBySlug(slug)) {
            slug = Slugs.uniqueSuffix(slug, UUID.randomUUID().toString().substring(0, 6));
        }
        Club club = new Club(request.name().trim(), slug, request.description(), request.logoUrl(), principal.id());
        clubRepository.save(club);
        clubMemberRepository.save(new ClubMember(club.getId(), principal.id(), ClubMemberRole.OWNER));
        return ClubDetail.from(club, 0);
    }

    @Transactional
    public ClubDetail update(UUID clubId, ClubRequests.Update request, UserPrincipal principal) {
        clubAccessService.requireClubsMember(clubId, principal);
        Club club = requireClub(clubId);
        if (request.name() != null) {
            if (request.name().isBlank()) {
                throw new ApiException(ErrorCode.VALIDATION_FAILED, "Club name cannot be empty.");
            }
            club.setName(request.name().trim());
        }
        if (request.description() != null) {
            club.setDescription(request.description());
        }
        if (request.logoUrl() != null) {
            club.setLogoUrl(request.logoUrl());
        }
        if (request.status() != null) {
            club.setStatus(request.status());
        }
        clubRepository.save(club);
        return ClubDetail.from(club, eventRepository.countByClubId(clubId));
    }

    @Transactional(readOnly = true)
    public List<UserView> organizers(UUID clubId, UserPrincipal principal) {
        clubAccessService.requireClubsMember(clubId, principal);
        return clubMemberRepository.findByClubId(clubId).stream()
                .map(member -> userRepository.findById(member.getUserId()).orElse(null))
                .filter(java.util.Objects::nonNull)
                .map(UserView::from)
                .toList();
    }

    @Transactional
    public UserView assignOrganizer(UUID clubId, String email, UserPrincipal principal) {
        requireAdmin(principal);
        requireClub(clubId);
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "No user with this email."));
        if (clubMemberRepository.existsByClubIdAndUserId(clubId, user.getId())) {
            throw new ApiException(ErrorCode.CONFLICT, "This user already manages the club.");
        }
        clubMemberRepository.save(new ClubMember(clubId, user.getId(), ClubMemberRole.ORGANIZER));
        return UserView.from(user);
    }

    @Transactional
    public void removeOrganizer(UUID clubId, UUID userId, UserPrincipal principal) {
        requireAdmin(principal);
        ClubMember membership = clubMemberRepository.findByClubIdAndUserId(clubId, userId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "This user is not a club organizer."));
        if (membership.getMemberRole() == ClubMemberRole.OWNER && clubMemberRepository.findByClubId(clubId).size() <= 1) {
            throw new ApiException(ErrorCode.CONFLICT, "A club needs at least one owner.");
        }
        clubMemberRepository.delete(membership);
    }

    private void requireAdmin(UserPrincipal principal) {
        if (principal == null || !principal.isAdmin()) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Only an admin can do this.");
        }
    }

    public Club requireClub(UUID clubId) {
        return clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Club not found."));
    }
}

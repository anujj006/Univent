package com.univent.admin;

import com.univent.club.Club;
import com.univent.club.ClubMember;
import com.univent.club.ClubMemberRepository;
import com.univent.club.ClubRepository;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.common.page.PageResponse;
import com.univent.event.EventRepository;
import com.univent.event.EventStatus;
import com.univent.registration.RegistrationRepository;
import com.univent.registration.RegistrationStatus;
import com.univent.user.User;
import com.univent.user.UserRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final ClubRepository clubRepository;
    private final ClubMemberRepository clubMemberRepository;
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;

    public AdminService(UserRepository userRepository, ClubRepository clubRepository,
                        ClubMemberRepository clubMemberRepository, EventRepository eventRepository,
                        RegistrationRepository registrationRepository) {
        this.userRepository = userRepository;
        this.clubRepository = clubRepository;
        this.clubMemberRepository = clubMemberRepository;
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.AdminUser> users(String q, Pageable pageable) {
        String query = q == null || q.isBlank() ? null : q.trim();
        org.springframework.data.jpa.domain.Specification<User> spec = (root, cq, cb) -> {
            if (query == null) {
                return cb.conjunction();
            }
            String pattern = "%" + query.toLowerCase() + "%";
            return cb.or(cb.like(cb.lower(root.get("fullName")), pattern),
                    cb.like(cb.lower(root.get("email")), pattern));
        };
        return PageResponse.of(userRepository.findAll(spec, pageable), this::adminUser);
    }

    @Transactional
    public AdminDtos.AdminUser setActive(UUID userId, boolean active) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "User not found."));
        if (user.getId().equals(userId) && !active) {
            throw new ApiException(ErrorCode.CONFLICT, "You cannot deactivate your own account.");
        }
        user.setActive(active);
        userRepository.save(user);
        return adminUser(user);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.AdminClub> clubs(String q, Pageable pageable) {
        String query = q == null || q.isBlank() ? null : q.trim();
        org.springframework.data.jpa.domain.Specification<Club> spec = (root, cq, cb) -> query == null
                ? cb.conjunction()
                : cb.like(cb.lower(root.get("name")), "%" + query.toLowerCase() + "%");
        return PageResponse.of(clubRepository.findAll(spec, pageable),
                club -> new AdminDtos.AdminClub(club.getId(), club.getName(), club.getSlug(), club.getStatus(),
                        eventRepository.countByClubId(club.getId())));
    }

    @Transactional(readOnly = true)
    public AdminDtos.PlatformSummary summary() {
        return new AdminDtos.PlatformSummary(
                userRepository.count(),
                clubRepository.count(),
                eventRepository.count(),
                eventRepository.countByStatus(EventStatus.PUBLISHED),
                registrationRepository.countByStatus(RegistrationStatus.CONFIRMED));
    }

    private AdminDtos.AdminUser adminUser(User user) {
        List<AdminDtos.Membership> memberships = new ArrayList<>();
        for (ClubMember membership : clubMemberRepository.findByUserId(user.getId())) {
            Club club = clubRepository.findById(membership.getClubId()).orElse(null);
            if (club != null) {
                memberships.add(new AdminDtos.Membership(club.getId(), club.getName(), membership.getMemberRole()));
            }
        }
        return new AdminDtos.AdminUser(user.getId(), user.getFullName(), user.getEmail(), user.getRole(),
                user.isActive(), user.getCreatedAt(), memberships);
    }
}

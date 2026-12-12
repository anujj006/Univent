package com.univent.user;

import com.univent.club.Club;
import com.univent.club.ClubMember;
import com.univent.club.ClubMemberRepository;
import com.univent.club.ClubRepository;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.security.UserPrincipal;
import com.univent.user.dto.MeResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserRepository userRepository;
    private final ClubMemberRepository clubMemberRepository;
    private final ClubRepository clubRepository;

    public UserController(UserRepository userRepository, ClubMemberRepository clubMemberRepository,
                          ClubRepository clubRepository) {
        this.userRepository = userRepository;
        this.clubMemberRepository = clubMemberRepository;
        this.clubRepository = clubRepository;
    }

    @GetMapping("/me")
    public MeResponse me(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(ErrorCode.UNAUTHENTICATED, "Log in first.");
        }
        User user = userRepository.findById(principal.id())
                .orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED, "Account is not available."));
        List<MeResponse.MembershipView> clubs = new ArrayList<>();
        for (ClubMember membership : clubMemberRepository.findByUserId(user.getId())) {
            Club club = clubRepository.findById(membership.getClubId()).orElse(null);
            if (club != null) {
                clubs.add(new MeResponse.MembershipView(club.getId(), club.getName(), membership.getMemberRole()));
            }
        }
        return new MeResponse(user.getId(), user.getFullName(), user.getEmail(), user.getRole(), clubs);
    }
}

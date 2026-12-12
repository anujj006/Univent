package com.univent.club;

import com.univent.club.dto.ClubDetail;
import com.univent.club.dto.ClubRequests;
import com.univent.club.dto.ClubSummary;
import com.univent.common.page.PageResponse;
import com.univent.common.page.PageableFactory;
import com.univent.security.UserPrincipal;
import com.univent.user.dto.UserView;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/clubs")
public class ClubController {

    private static final Set<String> SORTABLE = Set.of("name", "createdAt", "status");

    private final ClubService clubService;

    public ClubController(ClubService clubService) {
        this.clubService = clubService;
    }

    @GetMapping
    public PageResponse<ClubSummary> list(@RequestParam(required = false) String q,
                                          @RequestParam(required = false) ClubStatus status,
                                          @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size,
                                          @RequestParam(required = false) String sort) {
        Pageable pageable = PageableFactory.of(page, size, sort, SORTABLE, Sort.by("name").ascending());
        return clubService.list(q, status, pageable);
    }

    @GetMapping("/{clubId}")
    public ClubDetail detail(@PathVariable UUID clubId) {
        return clubService.detail(clubId);
    }

    @PostMapping
    public ResponseEntity<ClubDetail> create(@Valid @RequestBody ClubRequests.Create request,
                                             @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(clubService.create(request, principal));
    }

    @PatchMapping("/{clubId}")
    public ClubDetail update(@PathVariable UUID clubId, @Valid @RequestBody ClubRequests.Update request,
                             @AuthenticationPrincipal UserPrincipal principal) {
        return clubService.update(clubId, request, principal);
    }

    @GetMapping("/{clubId}/organizers")
    public List<UserView> organizers(@PathVariable UUID clubId,
                                     @AuthenticationPrincipal UserPrincipal principal) {
        return clubService.organizers(clubId, principal);
    }

    @PostMapping("/{clubId}/organizers")
    public ResponseEntity<UserView> assign(@PathVariable UUID clubId,
                                           @Valid @RequestBody ClubRequests.AssignOrganizer request,
                                           @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clubService.assignOrganizer(clubId, request.email(), principal));
    }

    @DeleteMapping("/{clubId}/organizers/{userId}")
    public ResponseEntity<Void> remove(@PathVariable UUID clubId, @PathVariable UUID userId,
                                       @AuthenticationPrincipal UserPrincipal principal) {
        clubService.removeOrganizer(clubId, userId, principal);
        return ResponseEntity.noContent().build();
    }
}

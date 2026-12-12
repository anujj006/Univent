package com.univent.attendance;

import com.univent.attendance.dto.AttendanceDtos;
import com.univent.common.page.PageResponse;
import com.univent.common.page.PageableFactory;
import com.univent.registration.dto.RegistrationDtos;
import com.univent.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}")
public class CheckInController {

    private static final Set<String> SORTABLE = Set.of("checkedInAt");

    private final AttendanceService attendanceService;

    public CheckInController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @PostMapping("/check-ins")
    public CheckInResponse checkIn(@PathVariable UUID eventId,
                                   @Valid @RequestBody AttendanceDtos.CheckInRequest request,
                                   @AuthenticationPrincipal UserPrincipal principal) {
        return attendanceService.checkIn(eventId, request, principal);
    }

    @GetMapping("/attendance")
    public PageResponse<RegistrationDtos.Participant> attendance(
            @PathVariable UUID eventId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal UserPrincipal principal) {
        Pageable pageable = PageableFactory.of(page, size, "checkedInAt,desc", SORTABLE,
                Sort.by("checkedInAt").descending());
        return attendanceService.attendance(eventId, pageable, principal);
    }

    @GetMapping("/attendance/stats")
    public AttendanceDtos.AttendanceStats stats(@PathVariable UUID eventId,
                                                @AuthenticationPrincipal UserPrincipal principal) {
        return attendanceService.stats(eventId, principal);
    }
}

package com.univent.admin;

import com.univent.common.page.PageResponse;
import com.univent.common.page.PageableFactory;
import com.univent.event.EventStatus;
import com.univent.event.EventService;
import com.univent.event.dto.EventDtos;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final AdminService adminService;
    private final EventService eventService;

    public AdminController(AdminService adminService, EventService eventService) {
        this.adminService = adminService;
        this.eventService = eventService;
    }

    @GetMapping("/users")
    public PageResponse<AdminDtos.AdminUser> users(@RequestParam(required = false) String q,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageableFactory.of(page, size, "createdAt,desc", Set.of("createdAt", "fullName", "email"),
                Sort.by("createdAt").descending());
        return adminService.users(q, pageable);
    }

    @PatchMapping("/users/{userId}")
    public AdminDtos.AdminUser updateUser(@PathVariable UUID userId,
                                          @Valid @RequestBody AdminDtos.UpdateUser request) {
        return adminService.setActive(userId, request.isActive());
    }

    @GetMapping("/clubs")
    public PageResponse<AdminDtos.AdminClub> clubs(@RequestParam(required = false) String q,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageableFactory.of(page, size, "name,asc", Set.of("name", "createdAt", "status"),
                Sort.by("name").ascending());
        return adminService.clubs(q, pageable);
    }

    @GetMapping("/events")
    public PageResponse<EventDtos.EventDetail> events(@RequestParam(required = false) EventStatus status,
                                                      @RequestParam(required = false) UUID clubId,
                                                      @RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageableFactory.of(page, size, "startAt,desc",
                Set.of("startAt", "createdAt", "title", "status"), Sort.by("startAt").descending());
        return eventService.adminList(status, clubId, pageable);
    }

    @GetMapping("/summary")
    public AdminDtos.PlatformSummary summary() {
        return adminService.summary();
    }
}

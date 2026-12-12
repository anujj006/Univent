package com.univent.config;

import com.univent.club.Club;
import com.univent.club.ClubMember;
import com.univent.club.ClubMemberRepository;
import com.univent.club.ClubMemberRole;
import com.univent.club.ClubRepository;
import com.univent.event.Event;
import com.univent.event.EventRepository;
import com.univent.event.EventStatus;
import com.univent.user.User;
import com.univent.user.UserRepository;
import com.univent.user.UserRole;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Idempotent development seed: an admin account, one club, a demo organizer and three published events.
 * Turn it off with APP_SEED_ENABLED=false.
 */
@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository userRepository;
    private final ClubRepository clubRepository;
    private final ClubMemberRepository clubMemberRepository;
    private final EventRepository eventRepository;
    private final PasswordEncoder passwordEncoder;
    private final boolean enabled;
    private final boolean demo;
    private final String adminEmail;
    private final String password;

    public DataSeeder(UserRepository userRepository, ClubRepository clubRepository,
                      ClubMemberRepository clubMemberRepository, EventRepository eventRepository,
                      PasswordEncoder passwordEncoder,
                      @Value("${app.seed.enabled:true}") boolean enabled,
                      @Value("${app.seed.demo:true}") boolean demo,
                      @Value("${app.seed.admin-email}") String adminEmail,
                      @Value("${app.seed.password}") String password) {
        this.userRepository = userRepository;
        this.clubRepository = clubRepository;
        this.clubMemberRepository = clubMemberRepository;
        this.eventRepository = eventRepository;
        this.passwordEncoder = passwordEncoder;
        this.enabled = enabled;
        this.demo = demo;
        this.adminEmail = adminEmail.toLowerCase();
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        User admin = userRepository.findByEmail(adminEmail).orElseGet(() -> {
            User created = new User(adminEmail, passwordEncoder.encode(password), "Platform Admin", UserRole.ADMIN);
            userRepository.save(created);
            log.info("Seeded admin account {}", adminEmail);
            return created;
        });

        if (!demo || clubRepository.existsBySlug("coding-club")) {
            return;
        }

        User organizer = userRepository.findByEmail("organizer@univent.local").orElseGet(() -> {
            User created = new User("organizer@univent.local", passwordEncoder.encode(password), "Demo Organizer",
                    UserRole.STUDENT);
            userRepository.save(created);
            return created;
        });
        User student = userRepository.findByEmail("student@univent.local").orElseGet(() -> {
            User created = new User("student@univent.local", passwordEncoder.encode(password), "Demo Student",
                    UserRole.STUDENT);
            created.setStudentNumber("21CS1042");
            userRepository.save(created);
            return created;
        });

        Club club = new Club("Coding Club", "coding-club",
                "Weekly meetups, hacknights and workshops for student developers.", null, admin.getId());
        clubRepository.save(club);
        clubMemberRepository.save(new ClubMember(club.getId(), organizer.getId(), ClubMemberRole.OWNER));

        Club musicClub = new Club("Music Society", "music-society",
                "Open mic nights and practice sessions for campus musicians.", null, admin.getId());
        clubRepository.save(musicClub);
        clubMemberRepository.save(new ClubMember(musicClub.getId(), organizer.getId(), ClubMemberRole.ORGANIZER));

        Instant now = Instant.now();
        seedEvent(club, organizer, "Hacknight 2.0",
                "An evening of building, snacks and demos. Teams of up to four. Bring a laptop.",
                "CS Block, Room 204", now.plus(3, ChronoUnit.DAYS), 4, 60);
        seedEvent(club, organizer, "Intro to Spring Boot Workshop",
                "Hands-on session: build a REST API with Spring Boot and PostgreSQL. Laptops required.",
                "Lab 3, IT Building", now.plus(9, ChronoUnit.DAYS), 3, 40);
        seedEvent(club, organizer, "Open Source Sprint",
                "Pick a beginner-friendly issue and ship a pull request with a mentor.",
                "Library Seminar Hall", now.plus(16, ChronoUnit.DAYS), 5, 30);
        seedEvent(musicClub, organizer, "Acoustic Open Mic",
                "Sign up on the spot. Three songs or ten minutes, whichever comes first.",
                "Student Center Amphitheatre", now.plus(6, ChronoUnit.DAYS), 3, 80);

        log.info("Seeded demo clubs and events. Student account: {}", student.getEmail());
    }

    private void seedEvent(Club club, User organizer, String title, String description, String location,
                           Instant startAt, int hours, int capacity) {
        Event event = new Event(club.getId(), title, title.toLowerCase().replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", ""), organizer.getId());
        event.setDescription(description);
        event.setLocation(location);
        event.setStartAt(startAt);
        event.setEndAt(startAt.plus(hours, ChronoUnit.HOURS));
        event.setRegistrationOpenAt(Instant.now());
        event.setRegistrationCloseAt(startAt.minus(1, ChronoUnit.HOURS));
        event.setCapacity(capacity);
        event.setStatus(EventStatus.PUBLISHED);
        eventRepository.save(event);
    }
}

# univent — Backend Project Structure

Maven project, Spring Boot 4.2, Java 21. Base package `com.univent`.

## 1. Package tree

```
backend/
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/univent/
    │   │   ├── UniventApplication.java
    │   │   ├── config/
    │   │   │   ├── SecurityConfig.java
    │   │   │   ├── CorsConfig.java
    │   │   │   ├── JacksonConfig.java
    │   │   │   ├── OpenApiConfig.java
    │   │   │   ├── JpaAuditingConfig.java
    │   │   │   └── ClockConfig.java
    │   │   ├── security/
    │   │   │   ├── JwtService.java
    │   │   │   ├── JwtAuthenticationFilter.java
    │   │   │   ├── UserPrincipal.java
    │   │   │   ├── CurrentUser.java            (argument resolver / @AuthenticationPrincipal alias)
    │   │   │   ├── ClubAccessService.java      (club-level authorization)
    │   │   │   └── RestAuthenticationEntryPoint.java
    │   │   ├── auth/
    │   │   │   ├── AuthController.java
    │   │   │   ├── AuthService.java
    │   │   │   ├── RefreshTokenService.java
    │   │   │   ├── RefreshToken.java           (entity)
    │   │   │   ├── RefreshTokenRepository.java
    │   │   │   └── dto/ (LoginRequest, RegisterRequest, AuthResponse, TokenResponse)
    │   │   ├── user/
    │   │   │   ├── User.java
    │   │   │   ├── UserRole.java
    │   │   │   ├── UserRepository.java
    │   │   │   ├── UserService.java
    │   │   │   ├── UserController.java         (/users/me)
    │   │   │   └── dto/ (UserSummary, UserProfile, ClubMembershipView)
    │   │   ├── club/
    │   │   │   ├── Club.java
    │   │   │   ├── ClubStatus.java
    │   │   │   ├── ClubMember.java
    │   │   │   ├── ClubMemberRole.java
    │   │   │   ├── ClubRepository.java
    │   │   │   ├── ClubMemberRepository.java
    │   │   │   ├── ClubService.java
    │   │   │   ├── ClubController.java
    │   │   │   └── dto/ (ClubSummary, ClubDetail, CreateClubRequest, UpdateClubRequest, AssignOrganizerRequest)
    │   │   ├── event/
    │   │   │   ├── Event.java
    │   │   │   ├── EventStatus.java
    │   │   │   ├── EventRepository.java
    │   │   │   ├── EventService.java
    │   │   │   ├── EventController.java
    │   │   │   ├── PublicEventController.java
    │   │   │   └── dto/ (EventSummary, EventDetail, CreateEventRequest, UpdateEventRequest, EventWithStats)
    │   │   ├── registration/
    │   │   │   ├── Registration.java
    │   │   │   ├── RegistrationStatus.java
    │   │   │   ├── RegistrationRepository.java
    │   │   │   ├── RegistrationService.java
    │   │   │   ├── RegistrationController.java
    │   │   │   └── dto/ (RegistrationDetail, Participant, RegisterResponse)
    │   │   ├── ticket/
    │   │   │   ├── TicketService.java           (sign, verify, short code)
    │   │   │   ├── TicketToken.java
    │   │   │   └── TicketController.java
    │   │   ├── attendance/
    │   │   │   ├── Attendance.java
    │   │   │   ├── AttendanceRepository.java
    │   │   │   ├── AttendanceService.java
    │   │   │   ├── CheckInController.java
    │   │   │   └── dto/ (CheckInRequest, CheckInResponse, AttendanceStats)
    │   │   ├── admin/
    │   │   │   ├── AdminController.java
    │   │   │   ├── AdminService.java
    │   │   │   └── dto/ (AdminUser, AdminClub, PlatformSummary)
    │   │   └── common/
    │   │       ├── error/ (ApiException, ErrorCode, GlobalExceptionHandler, ProblemDetailFactory)
    │   │       ├── page/  (PageResponse, PageMapper)
    │   │       ├── audit/ (AuditLog, AuditLogRepository — optional)
    │   │       └── util/  (Slugs, TimeWindows)
    │   └── resources/
    │       ├── application.yml
    │       ├── application-dev.yml
    │       ├── application-prod.yml
    │       └── db/migration/
    │           ├── V1__init.sql
    │           ├── V2__refresh_tokens.sql
    │           └── V3__audit_log.sql        (optional)
    └── test/java/com/univent/
        ├── registration/RegistrationConcurrencyTest.java
        ├── attendance/CheckInConcurrencyTest.java
        ├── ticket/TicketServiceTest.java
        ├── security/ClubAuthorizationTest.java
        ├── api/AuthApiTest.java
        ├── api/EventApiTest.java
        └── support/ (PostgresTestBase, TestDataFactory)
```

## 2. Layer responsibilities

| Layer | Package | Responsibility | Must not |
| --- | --- | --- | --- |
| Controller | `*Controller` | HTTP mapping, status codes, `@Valid` on DTOs, call one service method, return DTO or `PageResponse` | Contain business rules, touch repositories, return entities |
| Service | `*Service` | Use cases, transactions, invariants, authorization checks that need data, mapping to DTOs | Build HTTP responses, parse cookies |
| Repository | `*Repository` | Spring Data JPA interfaces, entity queries, `@Modifying` atomic updates | Contain decisions about who may call them |
| Entity | package root of the module | Persistence model, JPA mappings, small domain helpers | Be serialized to JSON |
| DTO | `dto/` | Request and response shapes, Bean Validation annotations on requests | Hold entities |
| Mapper | static methods in `dto` or a `*Mapper` class | Entity → DTO conversion | Query the database |
| Security | `security/` | JWT parse and validate, filter, principal, club access checks | Hold business rules about events |
| Config | `config/` | Bean definitions only | Business logic |
| Exceptions | `common/error` | `ApiException` with an `ErrorCode`, one `@RestControllerAdvice` | Catch `Exception` and hide bugs |
| Common | `common/` | Paging envelope, time windows, slug helper | Depend on feature modules |

## 3. Dependency rules

- Controllers depend on services and DTOs only.
- Services depend on repositories of their own module, plus public methods of other modules' services.
- No repository of module A is injected into module B. Cross-module reads go through a service method.
- `common` and `security` depend on nothing feature-specific, except `security.ClubAccessService` which reads `ClubMemberRepository` because authorization is its job.
- Cycles are not allowed. `event` does not depend on `registration`; `registration` depends on `event`.

## 4. Key service contracts

```java
// club
ClubAccessService.requireManager(UUID clubId, UserPrincipal principal);   // ADMIN or club member
ClubAccessService.requireEventManager(UUID eventId, UserPrincipal principal); // resolves event -> club

// registration
RegistrationDetail register(UUID eventId, UserPrincipal student);
RegistrationDetail cancel(UUID registrationId, UserPrincipal owner);
PageResponse<RegistrationDetail> myRegistrations(UserPrincipal student, RegistrationFilter filter);

// ticket
String issueTicket(UUID registrationId, UserPrincipal requester);
TicketClaims verify(String token);   // throws ApiException(INVALID_TICKET / TICKET_EXPIRED)

// attendance
CheckInResponse checkIn(UUID eventId, String tokenOrCode, UserPrincipal organizer);
AttendanceStats stats(UUID eventId);
```

## 5. Configuration (`application.yml`)

```yaml
spring:
  datasource:
    url: ${DATABASE_URL}
    username: ${DATABASE_USERNAME}
    password: ${DATABASE_PASSWORD}
  jpa:
    hibernate.ddl-auto: validate
    open-in-view: false
    properties.hibernate.jdbc.time_zone: UTC
  flyway:
    enabled: true
    baseline-on-migrate: false
server:
  port: ${PORT:8080}
app:
  cors.allowed-origins: ${APP_CORS_ALLOWED_ORIGINS:http://localhost:3000}
  jwt:
    secret: ${JWT_SECRET}
    access-ttl: PT15M
    refresh-ttl: P7D
    issuer: univent
  ticket:
    signing-key: ${TICKET_SIGNING_KEY}     # base64, Ed25519 private key
    ttl-fallback: PT12H
  checkin:
    open-before: PT2H
    close-after: PT2H
```

Env var names only; no secrets in the file. See `07-security.md`.

## 6. Local run

```bash
# backend
cd backend && ./mvnw spring-boot:run

# frontend
cd frontend && npm run dev
```

Neon pooled connection string goes into `DATABASE_URL`; Flyway runs on startup. Add `?sslmode=require`.

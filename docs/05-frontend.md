# univent — Frontend Plan

Next.js 16 (App Router), TypeScript, Tailwind CSS, shadcn/ui, TanStack Query.

## 1. Routes

| Route | Access | Render | Responsibility |
| --- | --- | --- | --- |
| `/` | public | server | Hero, search box, next events, "how it works" |
| `/events` | public | server + client filters | List with search, club filter, date filter, pagination |
| `/events/[id]` | public | server | Detail: title, club, time, place, seats left, description, register button |
| `/login` | public | client | Email and password form |
| `/register` | public | client | Sign-up form |
| `/account/registrations` | student | client | Upcoming and past tabs, cancel action |
| `/account/tickets/[registrationId]` | student | client | QR code, event info, short code, download/print |
| `/organizer` | organizer | client | Summary cards, next events, attendance rate |
| `/organizer/events` | organizer | client | Table with status filter and counts |
| `/organizer/events/new` | organizer | client | Create draft form |
| `/organizer/events/[id]/edit` | organizer | client | Edit, publish, cancel |
| `/organizer/events/[id]/participants` | organizer | client | Participant table, attended filter |
| `/organizer/events/[id]/check-in` | organizer | client | Camera scanner + manual code + recent check-ins |
| `/admin` | admin | client | Platform totals |
| `/admin/clubs` | admin | client | Create club, assign organizer, change status |
| `/admin/users` | admin | client | List, activate/deactivate |
| `/admin/events` | admin | client | List and cancel events |
| `not-found.tsx`, `error.tsx` | public | server/client | Friendly 404 and error pages |

Access control on the client is a **user experience** guard only. The API enforces every rule. A student who types `/admin` sees a "not allowed" screen, and the admin API still returns 403.

## 2. Page responsibilities

### Public list
- Server component fetches page 1 with `revalidate = 60` for speed and sharing.
- Client component holds filters in the URL query string (`?q=&clubId=&from=`), so links and the back button work.
- Search input is debounced 300 ms.
- Event card shows title, club, date, place, seats left, status badge ("Almost full" under 10%).
- Empty state: "No events match. Clear filters."
- Error state: message plus retry button; the page still renders the frame.

### Event detail
- Shows `seatsLeft` from `capacity - confirmedCount`.
- Register button states: `Register`, `Registering…`, `You are registered` (with link to ticket), `Full`, `Registration closed`, `Event cancelled`.
- A 409 from the API maps to a specific message using the `code`.
- Unauthenticated user who clicks Register goes to `/login?next=/events/{id}`.

### Ticket page
- Renders the token as a QR image in the browser.
- Shows event, date, place, and the short code for manual check-in.
- Token refresh: if the API issues short-lived tokens (see `07-security.md`), a timer fetches a new one before `expiresAt`.
- Cancelled registration: QR hidden, clear cancelled banner.

### Check-in screen
- Two modes: camera scan and manual code entry.
- After each scan: big green "Checked in — name" or red "Already checked in at 14:03" or "Wrong event".
- Counter at the top: present / registered.
- Scanning pauses 1.5 s between reads to stop duplicate frames.
- Camera permission denied: show manual mode by default with a short note.

### Dashboards
- All three share a `DashboardShell`: sidebar (role-filtered), top bar with user menu, content area.
- Organizer and admin tables use a shared `DataTable` with server pagination.

## 3. Reusable components

| Component | Notes |
| --- | --- |
| `EventCard` | Used on home and list |
| `EventFilters` | Search, club select, date range, clear |
| `RegisterButton` | All button states and error mapping |
| `CapacityMeter` | Bar with `registered / capacity` |
| `StatusBadge` | Event and registration statuses with fixed colors |
| `TicketQR` | QR image from token, with short code |
| `QRScanner` | Camera wrapper, emits token strings |
| `ManualCodeForm` | Fallback check-in form |
| `DataTable` | Columns, pagination, empty and loading rows |
| `EmptyState`, `ErrorState`, `PageHeader`, `ConfirmDialog` | Shared page furniture |
| `RoleGate` | Hides navigation items the user cannot use |
| `FormField` | Label, input, error text (shadcn `Form` based) |
| `DateTimeRange` | Formats start/end in the user's timezone |

Use shadcn/ui for `button`, `input`, `card`, `table`, `dialog`, `select`, `tabs`, `badge`, `skeleton`, `toast`, `form`, `dropdown-menu`, `alert`.

## 4. Dashboard layouts

```
+---------------------------------------------------+
| logo | search              | notifications | user  |
+----------+----------------------------------------+
| nav      |  page header + primary action          |
| Overview |  +----------------------------------+  |
| Events   |  | summary cards (2-4)              |  |
| Check-in |  +----------------------------------+  |
| Settings |  | table or list with pagination    |  |
+----------+----------------------------------------+
```

- Student: no sidebar. A simple tabbed account page with a header.
- Organizer: sidebar with Overview, Events, Check-in. Club name in the header.
- Admin: sidebar with Overview, Clubs, Users, Events.
- Mobile: sidebar collapses to a sheet menu; tables become stacked cards under 640 px.

## 5. Authentication state

- `AuthProvider` holds `{user, accessToken}` in memory (React state/context). No `localStorage` for the access token.
- On first load the app calls `POST /auth/refresh` (cookie) to get an access token. If it fails, the user is anonymous.
- On a `401 TOKEN_EXPIRED`, an API client interceptor calls refresh once, retries the original request, and logs out if refresh fails. One shared refresh promise stops parallel refreshes.
- Login stores the user from the response; logout calls the API and clears memory.
- Guard component `RequireAuth role="ADMIN"` redirects to `/login?next=...` or shows "not allowed".
- The role shown in the UI comes from the server response. The frontend never decides permissions itself.

## 6. API integration strategy

- One typed client module `lib/api/client.ts`:
  - adds the base URL and auth header,
  - parses `problem+json` into `ApiError {status, code, message, fieldErrors}`,
  - handles the single refresh retry.
- Feature modules: `lib/api/events.ts`, `registrations.ts`, `clubs.ts`, `tickets.ts`, `admin.ts`. Each exports typed functions and query keys.
- Types: hand-written from `04-api.md`, or generated later from the OpenAPI document that springdoc produces. Hand-written first is faster.
- TanStack Query defaults: `staleTime: 30s`, `retry: 0` for mutations, `retry: 1` for queries, `refetchOnWindowFocus: false`.
- Mutations invalidate the affected keys: register/cancel → `['registrations']`, `['events', id]`; check-in → `['attendance', eventId]`.
- Public pages: server components call the API with `fetch(..., { next: { revalidate: 60 } })`. Never attach the user token there.
- Forms: React Hook Form + Zod on the client for fast feedback; the API validates again.

## 7. Loading, empty and error states

| Situation | UI |
| --- | --- |
| List loading | 6 skeleton cards or table skeleton rows |
| List empty (no events at all) | "No events yet" with a link to browse clubs |
| List empty (filters) | "No matches" + Clear filters |
| Detail loading | Skeleton header and two blocks |
| 404 | `not-found.tsx` with a link to `/events` |
| 401 | redirect to login with `next` |
| 403 | "You do not have access" card, no retry loop |
| 409 on register | Inline alert with the mapped code message |
| 5xx | Error card with Retry; log the request id |
| Mutation in flight | Button spinner + disabled; no optimistic capacity change |
| Camera denied | Manual code mode with a note |

## 8. Accessibility and quality

- Every input has a label; errors use `aria-describedby`.
- Focus moves to the first invalid field on submit.
- Status is not shown by color alone: badges include text.
- Check-in feedback is announced with `aria-live="polite"`.
- Test at 360 px, 768 px and 1280 px.
- `next/image` for posters; `alt` text from the event title.

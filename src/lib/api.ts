const ENV_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
const IS_LOCAL = typeof window !== "undefined" && LOCAL_HOSTS.includes(window.location.hostname);

const RAW_BASE = ENV_BASE || (IS_LOCAL ? "http://127.0.0.1:8080/api/v1" : "");

export const API_BASE = RAW_BASE.replace(/\/$/, "");

export type ApiFailure = Error & { status: number; code?: string };

let accessToken: string | null = null;
let tokenListener: ((token: string | null) => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
  tokenListener?.(token);
}

/** Lets the app keep its saved session in step with refreshed tokens. */
export function setTokenListener(listener: ((token: string | null) => void) | null) {
  tokenListener = listener;
}

function failure(status: number, message: string, code?: string): ApiFailure {
  const error = new Error(message) as ApiFailure;
  error.status = status;
  if (code) error.code = code;
  return error;
}

async function request<T>(path: string, init: RequestInit = {}, auth = true, allowRefresh = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set("Content-Type", "application/json");
  if (auth && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  if (!API_BASE) {
    throw failure(0, "The API address is not set. Add VITE_API_BASE_URL in the hosting settings and redeploy.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: "include" });
  } catch {
    throw failure(
      0,
      IS_LOCAL
        ? "The API is not reachable. Start the backend and try again."
        : "The API is not reachable. Check that the backend is running and that VITE_API_BASE_URL is correct.",
    );
  }

  if (response.status === 401 && auth && allowRefresh) {
    try {
      await refreshAccessToken();
      return await request<T>(path, init, auth, false);
    } catch {
      // Fall through to the original error.
    }
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    let code: string | undefined;
    try {
      const problem = (await response.json()) as { detail?: string; title?: string; code?: string };
      message = problem.detail ?? problem.title ?? message;
      code = problem.code;
    } catch {
      // Keep the status message.
    }
    if (response.status === 401 && code !== "BAD_CREDENTIALS") {
      message = "Your session expired. Sign in again.";
    }
    throw failure(response.status, message, code);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/* ---------- Shared shapes ---------- */

export type Page<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type Role = "STUDENT" | "ADMIN";

export type UserView = {
  id: string;
  fullName: string;
  email: string;
  role: Role;
};

export type AuthResponse = {
  accessToken: string;
  expiresIn: number;
  user: UserView;
};

export type MeResponse = UserView & {
  clubs: { id: string; name: string; memberRole: string }[];
};

export type ClubRef = { id: string; name: string; slug: string };

export type ClubSummary = {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  status: "ACTIVE" | "SUSPENDED" | string;
};

export type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";

export type EventSummary = {
  id: string;
  title: string;
  slug: string;
  club: ClubRef;
  location: string;
  startAt: string;
  endAt: string;
  imageUrl?: string | null;
  capacity: number;
  seatsLeft: number;
  status: EventStatus;
};

export type EventDetail = EventSummary & {
  description?: string | null;
  registrationOpenAt: string;
  registrationCloseAt: string;
  confirmedCount: number;
  cancelledReason?: string | null;
  myRegistrationId?: string | null;
};

export type RegistrationDetail = {
  id: string;
  shortCode: string;
  event: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    location: string;
    clubName?: string | null;
  };
  status: "CONFIRMED" | "CANCELLED" | string;
  registeredAt: string;
  cancelledAt?: string | null;
  attended: boolean;
  checkedInAt?: string | null;
};

export type Participant = {
  registrationId: string;
  student: { id: string; fullName: string; studentNumber?: string | null } | null;
  registeredAt: string;
  attended: boolean;
  checkedInAt?: string | null;
};

export type OrganizerClubStats = {
  id: string;
  name: string;
  eventCount: number;
  upcomingCount: number;
  registeredTotal: number;
  attendedTotal: number;
};

export type OrganizerEvent = {
  id: string;
  title: string;
  status: EventStatus;
  startAt: string;
  capacity: number;
  registered: number;
  attended: number;
  seatsLeft: number;
};

export type AttendanceStats = {
  capacity: number;
  registered: number;
  attended: number;
  attendanceRate: number;
};

export type CheckInResponse = {
  participant: Participant;
  alreadyAttended: boolean;
  stats: AttendanceStats;
};

export type CreateEventInput = {
  title: string;
  description?: string;
  location: string;
  imageUrl?: string;
  startAt: string;
  endAt: string;
  registrationCloseAt: string;
  capacity: number;
};

export type TokenResponse = { accessToken: string; expiresIn: number };

let refreshPromise: Promise<string> | null = null;

/** Uses the httpOnly refresh cookie to get a new access token. */
export function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const result = await request<TokenResponse>("/auth/refresh", { method: "POST" }, false, false);
      setAccessToken(result.accessToken);
      return result.accessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/* ---------- Auth ---------- */

export function login(email: string, password: string) {
  return request<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }, false);
}

export function register(fullName: string, email: string, password: string) {
  return request<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ fullName, email, password }),
  }, false);
}

export function logout() {
  return request<void>("/auth/logout", { method: "POST" }).catch(() => undefined);
}

export function me() {
  return request<MeResponse>("/users/me");
}

/* ---------- Events and clubs ---------- */

export function listEvents(params: { q?: string; from?: string; size?: number } = {}) {
  const search = new URLSearchParams({ size: String(params.size ?? 100), sort: "startAt,asc" });
  if (params.q) search.set("q", params.q);
  if (params.from) search.set("from", params.from);
  return request<Page<EventSummary>>(`/events?${search.toString()}`, {}, false);
}

export function eventDetail(id: string) {
  return request<EventDetail>(`/events/${id}`);
}

export function listClubs(size = 100) {
  return request<Page<ClubSummary>>(`/clubs?size=${size}`, {}, false);
}

/* ---------- Student ---------- */

export function myRegistrations() {
  return request<Page<RegistrationDetail>>("/me/registrations?size=100");
}

export function registerForEvent(eventId: string) {
  return request<RegistrationDetail>(`/events/${eventId}/registrations`, { method: "POST" });
}

export function cancelRegistration(registrationId: string) {
  return request<RegistrationDetail>(`/registrations/${registrationId}`, { method: "DELETE" });
}

/* ---------- Organizer ---------- */

export function organizerSummary() {
  return request<OrganizerClubStats[]>("/organizer/summary");
}

export function organizerEvents(size = 100) {
  return request<Page<OrganizerEvent>>(`/organizer/events?size=${size}&sort=startAt,desc`);
}

export function createEvent(clubId: string, input: CreateEventInput) {
  return request<EventDetail>(`/clubs/${clubId}/events`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function publishEvent(eventId: string) {
  return request<EventDetail>(`/events/${eventId}/publish`, { method: "POST" });
}

export function participants(eventId: string, size = 100) {
  return request<Page<Participant>>(`/events/${eventId}/registrations?size=${size}&sort=registeredAt,asc`);
}

export function checkIn(eventId: string, code: string) {
  return request<CheckInResponse>(`/events/${eventId}/check-ins`, {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function attendanceStats(eventId: string) {
  return request<AttendanceStats>(`/events/${eventId}/attendance/stats`);
}

/* ---------- Demo accounts ---------- */

const demoEmail = {
  student: (import.meta.env.VITE_DEMO_STUDENT_EMAIL as string | undefined) ?? "student@univent.local",
  organizer: (import.meta.env.VITE_DEMO_ORGANIZER_EMAIL as string | undefined) ?? "organizer@univent.local",
};

const demoPassword = (import.meta.env.VITE_DEMO_PASSWORD as string | undefined) ?? "Passw0rd123";

export function demoLogin(role: "student" | "organizer") {
  return login(demoEmail[role], demoPassword);
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Try again.";
}

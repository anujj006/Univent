import type {
  ClubSummary,
  EventDetail,
  Participant,
  RegistrationDetail,
} from "../../lib/api";
import { fmtDay, fmtMonth, fmtTime, fmtWeekday, localIsoDay, shortCodeOf } from "../../lib/format";

export type StudentEvent = {
  id: string;
  title: string;
  host: string;
  clubId: string;
  weekday: string;
  day: number;
  month: string;
  iso: string;
  time: string;
  venue: string;
  price: string;
  seats: string;
  confirmed: number;
  capacity: number;
  category: string;
  description: string;
  image: string;
  code: string;
};

export type Club = {
  id: string;
  name: string;
  initials: string;
  kind: string;
  accent: string;
  ink: string;
  next: string;
};

export type Guest = {
  id: string;
  eventId: string;
  name: string;
  code: string;
  time: string;
  checkedIn: boolean;
  studentNumber?: string | null;
};

export type OrganizerStatus = "Live" | "Draft" | "Published" | "Cancelled" | "Completed";

export type OrganizerEvent = {
  id: string;
  title: string;
  when: string;
  room: string;
  filled: number;
  cap: number;
  checked: number;
  status: OrganizerStatus;
  live: boolean;
  image: string;
  startAt: string;
  endAt: string;
};

const FALLBACK_IMAGES = [
  "/events/design-after-dark.jpg",
  "/events/ceramics.jpg",
  "/events/jazz.jpg",
  "/events/trail.jpg",
  "/events/founders.jpg",
  "/events/midnight.jpg",
];

const ACCENTS: { accent: string; ink: string }[] = [
  { accent: "#b85a45", ink: "#fff8ea" },
  { accent: "#d8b06a", ink: "#2b0a0d" },
  { accent: "#4e5541", ink: "#f7f0e1" },
  { accent: "#8a4a52", ink: "#fff8ea" },
  { accent: "#a5723e", ink: "#fff8ea" },
  { accent: "#6d4a63", ink: "#fff8ea" },
];

function hash(value: string) {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

export function imageFor(id: string, imageUrl?: string | null, title?: string) {
  if (imageUrl) return imageUrl;
  const label = (title ?? "").toLowerCase();
  if (/acoustic|music|jazz|concert|mic/.test(label)) return "/events/jazz.jpg";
  if (/hack|code|sprint|spring|boot|workshop/.test(label)) return "/events/design-after-dark.jpg";
  if (/trail|run|walk|hike/.test(label)) return "/events/trail.jpg";
  if (/ceramic|pottery|clay/.test(label)) return "/events/ceramics.jpg";
  if (/founder|table|talk|panel/.test(label)) return "/events/founders.jpg";
  if (/night|midnight|movie|film/.test(label)) return "/events/midnight.jpg";
  return FALLBACK_IMAGES[hash(id) % FALLBACK_IMAGES.length];
}

export function initialsOf(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function toStudentEvent(detail: EventDetail, registration?: RegistrationDetail): StudentEvent {
  return {
    id: detail.id,
    title: detail.title,
    host: detail.club.name,
    clubId: detail.club.id,
    weekday: fmtWeekday(detail.startAt),
    day: Number(fmtDay(detail.startAt)),
    month: fmtMonth(detail.startAt),
    iso: localIsoDay(detail.startAt),
    time: fmtTime(detail.startAt),
    venue: detail.location,
    price: "Free",
    seats: detail.seatsLeft <= 0 ? "Full" : `${detail.seatsLeft} spots left`,
    confirmed: detail.confirmedCount,
    capacity: detail.capacity,
    category: detail.club.name,
    description: detail.description ?? "The organizer has not added a description yet.",
    image: imageFor(detail.id, detail.imageUrl, detail.title),
    code: registration?.shortCode ?? "",
  };
}

/** A pass built from a registration, so tickets still show when the event list is filtered. */
export function registrationToEvent(registration: RegistrationDetail): StudentEvent {
  const start = registration.event.startAt;
  return {
    id: registration.event.id,
    title: registration.event.title,
    host: registration.event.clubName ?? "Campus club",
    clubId: "",
    weekday: fmtWeekday(start),
    day: Number(fmtDay(start)),
    month: fmtMonth(start),
    iso: localIsoDay(start),
    time: fmtTime(start),
    venue: registration.event.location,
    price: "Free",
    seats: registration.attended ? "You are checked in" : "Seat confirmed",
    confirmed: 1,
    capacity: 1,
    category: registration.event.clubName ?? "Campus club",
    description: "",
    image: imageFor(registration.event.id, null, registration.event.title),
    code: registration.shortCode,
  };
}

export function clubView(club: ClubSummary, events: StudentEvent[]): Club {
  const palette = ACCENTS[hash(club.name) % ACCENTS.length];
  const next = events.find((event) => event.clubId === club.id);
  return {
    id: club.id,
    name: club.name,
    initials: initialsOf(club.name),
    kind: "Campus club",
    accent: palette.accent,
    ink: palette.ink,
    next: next ? `${next.title} · ${next.weekday}` : "No upcoming events",
  };
}

export function toOrganizerEvent(detail: EventDetail, stats?: { registered: number; attended: number }): OrganizerEvent {
  const start = new Date(detail.startAt).getTime();
  const end = new Date(detail.endAt).getTime();
  const now = Date.now();
  const live = start <= now && now <= end;
  const status: OrganizerStatus =
    detail.status === "DRAFT"
      ? "Draft"
      : detail.status === "CANCELLED"
        ? "Cancelled"
        : detail.status === "COMPLETED"
          ? "Completed"
          : live
            ? "Live"
            : "Published";

  return {
    id: detail.id,
    title: detail.title,
    when: `${fmtWeekday(detail.startAt)} ${fmtDay(detail.startAt)} ${fmtMonth(detail.startAt)} · ${fmtTime(detail.startAt)}`,
    room: detail.location,
    filled: stats?.registered ?? detail.confirmedCount,
    cap: detail.capacity,
    checked: stats?.attended ?? 0,
    status,
    live,
    image: imageFor(detail.id, detail.imageUrl, detail.title),
    startAt: detail.startAt,
    endAt: detail.endAt,
  };
}

export function toGuest(participant: Participant, eventId: string): Guest {
  return {
    id: participant.registrationId,
    eventId,
    name: participant.student?.fullName ?? "Guest",
    code: shortCodeOf(participant.registrationId),
    time: participant.checkedInAt ? fmtTime(participant.checkedInAt) : "—",
    checkedIn: participant.attended,
    studentNumber: participant.student?.studentNumber,
  };
}

import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import SpaceShell from "./SpaceShell";
import type { NavItem } from "./SpaceShell";
import {
  cancelRegistration,
  errorMessage,
  eventDetail,
  listClubs,
  listEvents,
  myRegistrations,
  registerForEvent,
} from "../../lib/api";
import type { RegistrationDetail } from "../../lib/api";
import { clubView, registrationToEvent, toStudentEvent } from "./space-data";
import type { Club, StudentEvent } from "./space-data";

type Props = {
  onExit: () => void;
  userName?: string;
};

type Tab = "discover" | "tickets" | "clubs" | "calendar";

const NAV: NavItem[] = [
  { id: "discover", label: "Discover" },
  { id: "tickets", label: "My tickets" },
  { id: "clubs", label: "Clubs" },
  { id: "calendar", label: "Calendar" },
];

const CODE = ["1110111", "1010101", "1110111", "0001010", "1110111", "1000100", "1110111"];
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const rise = (delay: number) => ({ "--rise-delay": `${delay}ms` }) as CSSProperties;

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" />
    </svg>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#9a7040]">{children}</p>;
}

export default function StudentSpace({ onExit, userName }: Props) {
  const [tab, setTab] = useState<Tab>("discover");
  const [query, setQuery] = useState("");
  const [events, setEvents] = useState<StudentEvent[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationDetail[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [followed, setFollowed] = useState<string[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Escape closes the event sheet. It must not reach the app's "leave space" handler.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !openId) return;
      event.stopPropagation();
      setOpenId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openId]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [eventPage, registrationPage, clubPage] = await Promise.all([
        listEvents({ size: 100 }),
        myRegistrations(),
        listClubs(),
      ]);

      const details = await Promise.all(
        eventPage.content.map((event) => eventDetail(event.id).catch(() => null)),
      );
      const live = details.filter((detail): detail is NonNullable<typeof detail> => detail !== null);
      const mine = registrationPage.content;

      setEvents(live.map((detail) => toStudentEvent(detail, mine.find((reg) => reg.event.id === detail.id))));
      setRegistrations(mine);
      const views = clubPage.content.map((club) => clubView(club, live.map((detail) => toStudentEvent(detail))));
      setClubs(views);
      setFollowed((current) => (current.length ? current : views.map((club) => club.id)));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const needle = query.trim().toLowerCase();
  const match = (event: StudentEvent) =>
    !needle ||
    `${event.title} ${event.host} ${event.venue} ${event.category}`.toLowerCase().includes(needle);

  const visibleEvents = events.filter(match);
  const joined = registrations.map((registration) => registration.event.id);
  const tickets = registrations.map(registrationToEvent).sort((a, b) => a.iso.localeCompare(b.iso));
  const visibleClubs = clubs.filter(
    (club) => !needle || `${club.name} ${club.kind}`.toLowerCase().includes(needle),
  );

  const openEvent = events.find((event) => event.id === openId) ?? null;
  const hero = events[0];
  const heroJoined = hero ? joined.includes(hero.id) : false;
  const heroPercent = hero && hero.capacity > 0 ? Math.min(100, Math.round((hero.confirmed / hero.capacity) * 100)) : 0;

  const monthKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
  const monthLabel = cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const firstOffset = (new Date(cursor.getFullYear(), cursor.getMonth(), 1).getDay() + 6) % 7;
  const eventsOnDay = (date: number) => events.filter((event) => event.iso === `${monthKey}-${String(date).padStart(2, "0")}`);
  const list = tab === "calendar" && day ? events.filter((event) => event.iso === day) : visibleEvents;

  const reserve = async (id: string) => {
    setBusyId(id);
    setActionError(null);
    try {
      await registerForEvent(id);
      await load();
      setOpenId(null);
      setTab("tickets");
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async (eventId: string) => {
    const registration = registrations.find((item) => item.event.id === eventId);
    if (!registration) return;
    setBusyId(eventId);
    setActionError(null);
    try {
      await cancelRegistration(registration.id);
      await load();
      setOpenId(null);
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusyId(null);
    }
  };

  const toggleClub = (id: string) => {
    setFollowed((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
  };

  return (
    <SpaceShell
      kind="student"
      userName={userName}
      onExit={onExit}
      nav={NAV}
      active={tab}
      onTab={(id) => {
        setTab(id as Tab);
        setQuery("");
      }}
      search={{ value: query, onChange: setQuery, placeholder: "Find an event or club" }}
    >
      {/* Page head */}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 px-1">
        <div className="space-rise">
          <Eyebrow>
            {tab === "calendar" ? monthLabel : "Fall term · live from your campus API"}
          </Eyebrow>
          <h1 className="mt-3 text-[40px] font-medium leading-[0.98] tracking-[-0.05em] sm:text-[54px]">
            {tab === "discover" && (
              <>
                Good evening, <span className="space-display italic tracking-[-0.01em]">{userName?.split(" ")[0] || "Ada"}.</span>
              </>
            )}
            {tab === "tickets" && "Your tickets."}
            {tab === "clubs" && "Your people."}
            {tab === "calendar" && "This month."}
          </h1>
          <p className="mt-3 max-w-[470px] text-[13.5px] leading-[1.65] text-plum/55">
            {tab === "discover" && "Every published event on campus, loaded from the database. Save a seat and the pass appears in My tickets."}
            {tab === "tickets" && "Every pass you hold, ready at the door. Show the code and walk in."}
            {tab === "clubs" && "The clubs registered on campus. Follow one to keep its events close."}
            {tab === "calendar" && "Pick a day to see what is on. Days with events are marked."}
          </p>
        </div>

        <div className="space-rise flex items-end gap-7 sm:gap-9" style={rise(90)}>
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.18em] text-plum/40">Tickets</p>
            <p className="mt-1 text-[30px] font-medium leading-none tracking-[-0.04em] tabular-nums">{tickets.length}</p>
          </div>
          <span className="mb-1 h-8 w-px" style={{ background: "var(--space-line-strong)" }} />
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.18em] text-plum/40">Following</p>
            <p className="mt-1 text-[30px] font-medium leading-none tracking-[-0.04em] tabular-nums">
              {followed.length}
              <span className="ml-1 text-[12px] font-normal tracking-normal text-plum/40">clubs</span>
            </p>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[1rem] border border-[#d9b3a8] bg-[#f6e4dd] px-4 py-3" role="alert">
          <p className="m-0 text-[12px] text-[#7c2d20]">{actionError}</p>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="cursor-pointer rounded-full border border-[#c98a7a]/60 bg-transparent px-3 py-1 text-[10.5px] text-[#7c2d20]"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <LoadingCard label="Loading events, tickets and clubs…" />
      ) : error ? (
        <ErrorCard message={error} onRetry={() => void load()} />
      ) : (
        <>
          {(tab === "discover" || tab === "calendar") && (
            <>
              {tab === "discover" && hero && (
                <section className="space-rise mt-8" style={rise(140)}>
                  <div className="bezel">
                    <div className="relative overflow-hidden rounded-[calc(2rem-8px)] bg-plum">
                      <img
                        src={hero.image}
                        alt=""
                        className="space-photo h-[440px] w-full object-cover sm:h-[460px]"
                      />
                      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(33,7,10,0.25)_0%,rgba(33,7,10,0.05)_35%,rgba(28,6,9,0.85)_78%,rgba(24,5,8,0.96)_100%)]" />
                      <div className="space-haze pointer-events-none absolute -right-24 top-1/3 h-[320px] w-[320px] rounded-full bg-[radial-gradient(circle,rgba(243,225,173,0.28),transparent_65%)] blur-2xl" />

                      <div className="absolute inset-x-0 top-0 flex items-start justify-between p-5 sm:p-6">
                        <span className="flex items-center gap-2 rounded-full border border-cream/25 bg-plum/30 px-3 py-1.5 backdrop-blur-md">
                          <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                          <span className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-cream/85">Next on campus</span>
                        </span>
                        <div className="hidden text-right text-cream sm:block">
                          <p className="space-display text-[38px] leading-none tracking-[-0.02em]">{hero.day}</p>
                          <p className="mt-1 text-[9px] uppercase tracking-[0.24em] text-cream/55">{hero.month}</p>
                        </div>
                      </div>

                      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
                        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                          <div className="max-w-[540px]">
                            <p className="text-[9.5px] uppercase tracking-[0.22em] text-gold/85">
                              {hero.host} · Starts {hero.time}
                            </p>
                            <h2 className="space-display mt-2 text-[42px] leading-[0.92] text-cream sm:text-[62px]">
                              {hero.title}
                            </h2>
                            <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-cream/65">
                              <span>{hero.venue}</span>
                              <span className="h-[3px] w-[3px] rounded-full bg-cream/35" />
                              <span>{hero.price}</span>
                            </p>

                            <div className="mt-5 flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                disabled={busyId === hero.id}
                                onClick={() => (heroJoined ? setTab("tickets") : void reserve(hero.id))}
                                className="group inline-flex cursor-pointer items-center gap-2 rounded-full border-none bg-gold py-2 pl-5 pr-2 text-[12.5px] font-semibold text-plum transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-gold-soft active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
                              >
                                {busyId === hero.id ? "Saving seat…" : heroJoined ? "View your pass" : "Reserve a seat"}
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-plum text-gold transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px">
                                  <Arrow />
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setOpenId(hero.id)}
                                className="cursor-pointer rounded-full border border-cream/25 bg-cream/5 px-4 py-2.5 text-[12.5px] font-medium text-cream/85 backdrop-blur-md transition-colors hover:bg-cream/10 hover:text-cream"
                              >
                                Event details
                              </button>
                            </div>
                          </div>

                          <div className="w-full max-w-[230px] rounded-[1.1rem] border border-cream/15 bg-plum/25 p-4 backdrop-blur-md">
                            <div className="flex items-baseline justify-between text-cream/60">
                              <span className="text-[9.5px] uppercase tracking-[0.18em]">Seats</span>
                              <span className="text-[11px] tabular-nums">{hero.seats}</span>
                            </div>
                            <div className="seat-meter is-gold mt-2.5 bg-cream/15">
                              <span style={{ width: `${heroPercent}%` }} />
                            </div>
                            <p className="mt-3 text-[11px] leading-[1.5] text-cream/55">
                              {hero.confirmed} of {hero.capacity} seats taken. Cancel any time before the start.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
                <section className="space-rise" style={rise(220)}>
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--space-line-strong)" }}>
                    <div>
                      <Eyebrow>{tab === "calendar" ? (day ? "Filtered day" : "Month view") : "Coming up"}</Eyebrow>
                      <h2 className="mt-1.5 text-[22px] font-medium tracking-[-0.035em]">
                        {tab === "calendar"
                          ? day
                            ? `${Number(day.slice(8))} ${monthLabel}`
                            : "Every event this month"
                          : "Published events"}
                      </h2>
                    </div>
                    <span className="pb-1 text-[11.5px] tabular-nums text-plum/40">{list.length} events</span>
                  </div>

                  {list.length === 0 ? (
                    <div className="space-card mt-5 px-6 py-12 text-center">
                      <p className="space-display text-[24px]">Nothing here yet.</p>
                      <p className="mt-1 text-[12.5px] text-plum/50">
                        {needle ? "Try a different search." : "No published events match. Check back soon."}
                      </p>
                    </div>
                  ) : (
                    <ul className="mt-4 list-none space-y-3 p-0">
                      {list.map((event) => (
                        <li key={event.id}>
                          <div className="event-row group grid grid-cols-[92px_1fr] items-center gap-4 rounded-[1.25rem] border bg-paper p-2.5 sm:grid-cols-[136px_1fr_auto] sm:gap-5 sm:p-3" style={{ borderColor: "var(--space-line)" }}>
                            <button
                              type="button"
                              onClick={() => setOpenId(event.id)}
                              className="space-zoom relative h-[92px] cursor-pointer overflow-hidden rounded-[0.9rem] border-none bg-plum p-0 sm:h-[96px]"
                              aria-label={`Open ${event.title}`}
                            >
                              <img src={event.image} alt="" className="space-photo h-full w-full object-cover" />
                              <span className="absolute inset-0 bg-gradient-to-t from-plum/45 to-transparent" />
                              <span className="absolute left-2 top-2 rounded-full bg-paper/90 px-2 py-[3px] text-[9.5px] font-semibold uppercase tracking-[0.08em] text-plum">
                                {event.weekday} {event.day}
                              </span>
                            </button>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setOpenId(event.id)}
                                  className="cursor-pointer border-none bg-transparent p-0 text-left text-[15px] font-medium tracking-[-0.02em] transition-colors hover:text-wine"
                                >
                                  {event.title}
                                </button>
                                {joined.includes(event.id) && (
                                  <span className="rounded-full bg-gold/70 px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.12em] text-plum">
                                    Going
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 truncate text-[12px] text-plum/50">
                                {event.host} · {event.venue}
                              </p>
                              <p className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-plum/40">
                                <span className="tabular-nums">{event.time}</span>
                                <span className="h-[3px] w-[3px] rounded-full bg-plum/20" />
                                <span>{event.price}</span>
                                <span className="h-[3px] w-[3px] rounded-full bg-plum/20" />
                                <span className={joined.includes(event.id) ? "text-[#8a6d34]" : ""}>
                                  {joined.includes(event.id) ? "Seat saved" : event.seats}
                                </span>
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={busyId === event.id}
                              onClick={() => (joined.includes(event.id) ? setTab("tickets") : void reserve(event.id))}
                              className={`col-start-2 mt-2 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-[11.5px] font-medium transition-colors disabled:cursor-wait disabled:opacity-60 sm:col-start-3 sm:mt-0 ${
                                joined.includes(event.id)
                                  ? "border border-plum/15 bg-transparent text-plum/70 hover:bg-plum/5"
                                  : "border-none bg-plum text-cream hover:bg-wine"
                              }`}
                            >
                              {busyId === event.id ? "Working…" : joined.includes(event.id) ? "Pass" : "Reserve"}
                              <Arrow />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {tab === "calendar" && (
                    <div className="bezel mt-8">
                      <div className="bezel-core p-5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <Eyebrow>Month view</Eyebrow>
                            <h2 className="mt-1 text-[19px] font-medium tracking-[-0.03em]">{monthLabel}</h2>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Previous month"
                              onClick={() => {
                                setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1));
                                setDay(null);
                              }}
                              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border bg-transparent text-plum/60 hover:text-plum"
                              style={{ borderColor: "var(--space-line-strong)" }}
                            >
                              <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M9.5 3.5L5 8l4.5 4.5" /></svg>
                            </button>
                            <button
                              type="button"
                              aria-label="Next month"
                              onClick={() => {
                                setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1));
                                setDay(null);
                              }}
                              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border bg-transparent text-plum/60 hover:text-plum"
                              style={{ borderColor: "var(--space-line-strong)" }}
                            >
                              <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M6.5 3.5L11 8l-4.5 4.5" /></svg>
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[9px] uppercase tracking-[0.14em] text-plum/35">
                          {WEEKDAYS.map((label) => (
                            <span key={label} className="pb-1">{label}</span>
                          ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                          {Array.from({ length: firstOffset }).map((_, index) => (
                            <span key={`blank-${index}`} />
                          ))}
                          {Array.from({ length: daysInMonth }, (_, index) => index + 1).map((date) => {
                            const dayList = eventsOnDay(date);
                            const value = `${monthKey}-${String(date).padStart(2, "0")}`;
                            const selected = day === value;
                            return (
                              <button
                                key={date}
                                type="button"
                                onClick={() => setDay(selected ? null : value)}
                                aria-label={`${date} ${monthLabel}, ${dayList.length === 1 ? "1 event" : `${dayList.length} events`}`}
                                className={`relative flex h-11 cursor-pointer flex-col items-center justify-center rounded-[0.7rem] border text-[12.5px] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] sm:h-14 ${
                                  selected
                                    ? "border-plum bg-plum text-cream shadow-[0_8px_18px_-10px_rgba(43,10,13,0.9)]"
                                    : dayList.length
                                      ? "border-[#e2d5bf] bg-cream text-plum hover:border-plum/40 hover:bg-gold/25"
                                      : "border-transparent text-plum/40 hover:bg-cream/70"
                                }`}
                              >
                                {date}
                                {dayList.length > 0 && (
                                  <span className={`mt-1 h-[3px] w-[3px] rounded-full ${selected ? "bg-gold" : "bg-[#a67c4b]"}`} />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-4 text-[11px] text-plum/40">Dots mark days with an event. Select a day to filter the list above.</p>
                      </div>
                    </div>
                  )}
                </section>

                <aside className="flex flex-col gap-7">
                  <div className="space-rise" style={rise(300)}>
                    <div className="mb-3 flex items-baseline justify-between px-1">
                      <Eyebrow>Your next pass</Eyebrow>
                      <button
                        type="button"
                        onClick={() => setTab("tickets")}
                        className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-plum/45 underline decoration-plum/20 underline-offset-4 hover:text-plum"
                      >
                        All tickets
                      </button>
                    </div>
                    {tickets[0] ? (
                      <PassCard event={tickets[0]} onView={() => setTab("tickets")} onCancel={() => void cancel(tickets[0].id)} />
                    ) : (
                      <div className="space-card p-5">
                        <p className="text-[13px] font-medium">No pass yet.</p>
                        <p className="mt-1.5 text-[12px] leading-[1.6] text-plum/50">
                          Reserve a seat and it shows here, ready for the door.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-rise space-card p-5" style={rise(380)}>
                    <div className="flex items-baseline justify-between">
                      <Eyebrow>Clubs you follow</Eyebrow>
                      <button
                        type="button"
                        onClick={() => setTab("clubs")}
                        className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-plum/45 hover:text-plum"
                      >
                        See all
                      </button>
                    </div>
                    {clubs.length === 0 ? (
                      <p className="mt-4 text-[12px] text-plum/45">No clubs on campus yet.</p>
                    ) : (
                      <ul className="mt-4 list-none space-y-3 p-0">
                        {clubs.filter((club) => followed.includes(club.id)).slice(0, 4).map((club) => (
                          <li key={club.id} className="flex items-center gap-3">
                            <span
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.65rem] text-[10.5px] font-semibold ring-1 ring-inset ring-white/20"
                              style={{ background: club.accent, color: club.ink }}
                            >
                              {club.initials}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-medium">{club.name}</p>
                              <p className="truncate text-[11px] text-plum/45">{club.next}</p>
                            </div>
                            <span className="h-1.5 w-1.5 rounded-full bg-[#a67c4b]/70" />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-rise relative overflow-hidden rounded-[1.4rem] border border-plum/10 bg-plum p-5 text-cream" style={rise(440)}>
                    <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold/15 blur-2xl" />
                    <p className="text-[9.5px] uppercase tracking-[0.2em] text-gold/80">Campus note</p>
                    <p className="space-display mt-2 text-[23px] leading-[1.15]">
                      “The best rooms on campus are the ones you walk into alone.”
                    </p>
                    <p className="mt-3 text-[11px] text-cream/45">Freshers’ guide · updated Friday</p>
                  </div>
                </aside>
              </div>
            </>
          )}

          {tab === "tickets" && (
            <section className="mt-9 grid items-start gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
              <div>
                {tickets.length === 0 ? (
                  <div className="space-rise bezel" style={rise(140)}>
                    <div className="bezel-core px-6 py-16 text-center">
                      <p className="space-display text-[28px]">No tickets yet.</p>
                      <p className="mx-auto mt-2 max-w-[320px] text-[12.5px] leading-[1.6] text-plum/50">
                        Reserve a seat on Discover and your pass appears here.
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab("discover")}
                        className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full border-none bg-plum px-4 py-2.5 text-[12.5px] font-medium text-cream hover:bg-wine"
                      >
                        Browse events
                        <Arrow />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {tickets.map((event, index) => (
                      <div key={event.id} className="space-rise" style={rise(140 + index * 70)}>
                        <PassCard event={event} onView={() => setOpenId(event.id)} onCancel={() => void cancel(event.id)} full />
                      </div>
                    ))}
                  </div>
                )}
                <p className="mt-6 px-1 text-[11px] text-plum/40">
                  The short code works at the door when the scanner is busy. Codes are single use.
                </p>
              </div>

              <aside className="flex flex-col gap-5">
                <div className="space-rise relative overflow-hidden rounded-[1.4rem] bg-plum p-5 text-cream" style={rise(320)}>
                  <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-gold/15 blur-2xl" />
                  <p className="text-[9px] uppercase tracking-[0.2em] text-gold/80">At the door</p>
                  <ol className="mt-4 list-none space-y-3.5 p-0">
                    {["Open the pass and raise your screen brightness.", "Hold the code under the scanner at the door.", "Walk in. Staff see your name and seat."].map((step, index) => (
                      <li key={step} className="flex gap-3">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gold/30 font-mono text-[9px] text-gold/85">
                          {index + 1}
                        </span>
                        <p className="text-[11.5px] leading-[1.6] text-cream/65">{step}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="space-rise space-card p-5" style={rise(380)}>
                  <Eyebrow>Ticket rules</Eyebrow>
                  <dl className="mt-4 space-y-3 text-[11.5px]">
                    <div className="flex justify-between gap-4 border-b pb-3" style={{ borderColor: "var(--space-line)" }}>
                      <dt className="text-plum/45">Cancel</dt>
                      <dd className="m-0 text-right">Any time before the start</dd>
                    </div>
                    <div className="flex justify-between gap-4 border-b pb-3" style={{ borderColor: "var(--space-line)" }}>
                      <dt className="text-plum/45">Duplicate</dt>
                      <dd className="m-0 text-right">One seat per student</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-plum/45">Full event</dt>
                      <dd className="m-0 text-right">Reserve is blocked</dd>
                    </div>
                  </dl>
                </div>
              </aside>
            </section>
          )}

          {tab === "clubs" && (
            <section className="mt-9">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-3" style={{ borderColor: "var(--space-line-strong)" }}>
                <div>
                  <Eyebrow>Directory</Eyebrow>
                  <h2 className="mt-1.5 text-[22px] font-medium tracking-[-0.035em]">
                    {query ? `Matching “${query}”` : "All clubs this term"}
                  </h2>
                </div>
                <span className="pb-1 text-[11.5px] text-plum/40">{visibleClubs.length} of {clubs.length}</span>
              </div>

              {visibleClubs.length === 0 ? (
                <p className="space-card mt-5 px-5 py-10 text-center text-[13px] text-plum/50">No clubs match that search.</p>
              ) : (
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleClubs.map((club, index) => (
                    <ClubCard
                      key={club.id}
                      club={club}
                      followed={followed.includes(club.id)}
                      onToggle={() => toggleClub(club.id)}
                      delay={140 + index * 55}
                    />
                  ))}
                </div>
              )}
              <p className="mt-6 px-1 text-[11px] text-plum/40">
                Following is kept on this device. The API does not store follows yet.
              </p>
            </section>
          )}
        </>
      )}

      {/* Event detail */}
      {openEvent && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-plum/55 px-0 backdrop-blur-[3px] sm:items-center sm:px-5"
          onClick={() => setOpenId(null)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-detail-title"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-t-[1.6rem] bg-paper shadow-[0_40px_100px_rgba(24,5,8,0.5)] sm:rounded-[1.6rem]"
          >
            <div className="relative h-[190px] overflow-hidden">
              <img src={openEvent.image} alt="" className="space-photo h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-plum/80 via-plum/10 to-transparent" />
              <button
                type="button"
                onClick={() => setOpenId(null)}
                aria-label="Close"
                className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-cream/30 bg-plum/40 text-cream backdrop-blur-md hover:bg-plum/60"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <p className="text-[9.5px] uppercase tracking-[0.22em] text-gold/90">
                  {openEvent.category} · {openEvent.price}
                </p>
                <h2 id="event-detail-title" className="space-display mt-1.5 text-[34px] leading-[0.98] text-cream">
                  {openEvent.title}
                </h2>
                <p className="mt-1 text-[12px] text-cream/65">{openEvent.host}</p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <p className="text-[13px] leading-[1.7] text-plum/65">{openEvent.description}</p>

              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t pt-5 text-[12.5px]" style={{ borderColor: "var(--space-line)" }}>
                <div>
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-plum/35">When</dt>
                  <dd className="mt-1 m-0">{openEvent.weekday} {openEvent.day} {openEvent.month} · {openEvent.time}</dd>
                </div>
                <div>
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-plum/35">Where</dt>
                  <dd className="mt-1 m-0">{openEvent.venue}</dd>
                </div>
                <div>
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-plum/35">Seats</dt>
                  <dd className="mt-1 m-0">{joined.includes(openEvent.id) ? "Seat saved" : openEvent.seats}</dd>
                </div>
                <div>
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-plum/35">Ticket</dt>
                  <dd className="mt-1 m-0">{openEvent.price}</dd>
                </div>
              </dl>

              <div className="mt-6 flex gap-2">
                {joined.includes(openEvent.id) ? (
                  <>
                    <button
                      type="button"
                      onClick={() => { setOpenId(null); setTab("tickets"); }}
                      className="flex-1 cursor-pointer rounded-full border-none bg-plum px-4 py-3 text-[13px] font-medium text-cream hover:bg-wine"
                    >
                      View your pass
                    </button>
                    <button
                      type="button"
                      disabled={busyId === openEvent.id}
                      onClick={() => void cancel(openEvent.id)}
                      className="cursor-pointer rounded-full border bg-transparent px-4 py-3 text-[13px] font-medium text-plum/65 hover:bg-plum/5 disabled:cursor-wait disabled:opacity-60"
                      style={{ borderColor: "var(--space-line-strong)" }}
                    >
                      {busyId === openEvent.id ? "Cancelling…" : "Cancel"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === openEvent.id}
                    onClick={() => void reserve(openEvent.id)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-none bg-plum px-4 py-3 text-[13px] font-medium text-cream hover:bg-wine disabled:cursor-wait disabled:opacity-60"
                  >
                    {busyId === openEvent.id ? "Saving seat…" : "Reserve a seat"}
                    <Arrow />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </SpaceShell>
  );
}

function LoadingCard({ label }: { label: string }) {
  return (
    <div className="space-rise mt-10 bezel" style={rise(120)}>
      <div className="bezel-core flex flex-col items-center justify-center gap-3 px-6 py-20 text-center">
        <span className="h-2 w-2 animate-pulse rounded-full bg-plum/50" />
        <p className="text-[13px] text-plum/55">{label}</p>
      </div>
    </div>
  );
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="space-rise mt-10 bezel" style={rise(120)}>
      <div className="bezel-core px-6 py-12 text-center">
        <p className="space-display text-[26px]">We could not load your campus.</p>
        <p className="mx-auto mt-2 max-w-[420px] text-[12.5px] leading-[1.6] text-plum/55">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full border-none bg-plum px-4 py-2.5 text-[12.5px] font-medium text-cream hover:bg-wine"
        >
          Try again
          <Arrow />
        </button>
        <p className="mt-4 text-[11px] text-plum/40">Start the API on port 8080 and reload.</p>
      </div>
    </div>
  );
}

function PassCard({
  event,
  onView,
  onCancel,
  full = false,
}: {
  event: StudentEvent;
  onView: () => void;
  onCancel: () => void;
  full?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-[1.4rem] bg-plum text-cream shadow-[0_26px_60px_-34px_rgba(43,10,13,0.9)]">
      <div className={`relative overflow-hidden ${full ? "h-[150px]" : "h-[96px]"}`}>
        <img src={event.image} alt="" className="space-photo h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-plum via-plum/40 to-transparent" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <p className="text-[8.5px] font-medium uppercase tracking-[0.24em] text-gold/85">Campus pass</p>
          <span className="flex h-5 items-center rounded-full border border-gold/30 px-2 text-[8.5px] uppercase tracking-[0.1em] text-gold/90">
            {event.price}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <h3 className="space-display text-[26px] leading-[1.02] tracking-[-0.01em]">{event.title}</h3>
          <p className="mt-0.5 text-[11px] text-cream/55">{event.host}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 py-4 text-[11.5px]">
        <div>
          <p className="text-[8.5px] uppercase tracking-[0.16em] text-cream/40">Date</p>
          <p className="mt-1">{event.weekday} {event.day} {event.month}</p>
        </div>
        <div>
          <p className="text-[8.5px] uppercase tracking-[0.16em] text-cream/40">Door</p>
          <p className="mt-1">{event.time}</p>
        </div>
        <div>
          <p className="text-[8.5px] uppercase tracking-[0.16em] text-cream/40">Room</p>
          <p className="mt-1 truncate">{event.venue.split(",")[0]}</p>
        </div>
      </div>

      <div className="ticket-perf flex items-center gap-4 px-4 py-4">
        <div className="ticket-code h-[66px] w-[66px] shrink-0 rounded-[0.4rem] bg-cream p-2">
          {CODE.flatMap((row, rowIndex) =>
            row.split("").map((cell, cellIndex) => (
              <i key={`${rowIndex}-${cellIndex}`} className={cell === "0" ? "is-off" : ""} />
            )),
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[8.5px] uppercase tracking-[0.16em] text-cream/40">Short code</p>
          <p className="mt-1 font-mono text-[13.5px] tracking-[0.06em]">{event.code || "—"}</p>
          <div className="mt-1.5 flex gap-3">
            <button
              type="button"
              onClick={onView}
              className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-cream/50 underline decoration-cream/20 underline-offset-4 hover:text-cream"
            >
              Details
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-cream/50 underline decoration-cream/20 underline-offset-4 hover:text-cream"
            >
              Cancel seat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ClubCard({
  club,
  followed,
  onToggle,
  delay,
}: {
  club: Club;
  followed: boolean;
  onToggle: () => void;
  delay: number;
}) {
  return (
    <article className="event-card space-rise overflow-hidden rounded-[1.4rem] border bg-paper" style={{ ...rise(delay), borderColor: "var(--space-line)" }}>
      <div className="relative h-[104px] overflow-hidden" style={{ background: club.accent }}>
        <span className="space-display absolute -bottom-6 left-4 select-none text-[92px] leading-none opacity-25" style={{ color: club.ink }}>
          {club.initials}
        </span>
        <span className="absolute inset-0 bg-[radial-gradient(120%_100%_at_0%_0%,rgba(255,255,255,0.18),transparent_60%)]" />
        <span className="absolute right-3 top-3 rounded-full border border-white/25 bg-black/10 px-2 py-1 text-[8.5px] uppercase tracking-[0.16em] text-white/90 backdrop-blur-sm">
          {club.kind}
        </span>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-medium leading-tight tracking-[-0.02em]">{club.name}</h3>
          <button
            type="button"
            onClick={onToggle}
            className={`shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-[10.5px] font-medium transition-colors ${
              followed
                ? "border-plum/15 bg-transparent text-plum/55 hover:border-plum/35"
                : "border-plum bg-plum text-cream hover:bg-wine"
            }`}
          >
            {followed ? "Following" : "Follow"}
          </button>
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--space-line)" }}>
          <span className="text-[8.5px] uppercase tracking-[0.16em] text-plum/35">Next up</span>
          <span className="truncate text-[11.5px] text-plum/60">{club.next}</span>
        </div>
      </div>
    </article>
  );
}

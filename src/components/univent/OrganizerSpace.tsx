import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import SpaceShell from "./SpaceShell";
import type { NavItem } from "./SpaceShell";
import { GUESTS, ORGANIZER_EVENTS } from "./space-data";
import type { Guest, OrganizerEvent } from "./space-data";

type Props = {
  onExit: () => void;
};

type Tab = "overview" | "events" | "attendees" | "reports";

const NAV: NavItem[] = [
  { id: "overview", label: "Overview" },
  { id: "events", label: "Events" },
  { id: "attendees", label: "Attendees" },
  { id: "reports", label: "Reports" },
];

const rise = (delay: number) => ({ "--rise-delay": `${delay}ms` }) as CSSProperties;

const clock = () =>
  new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#9a7040]">{children}</p>;
}

export default function OrganizerSpace({ onExit }: Props) {
  const [tab, setTab] = useState<Tab>("overview");
  const [query, setQuery] = useState("");
  const [events, setEvents] = useState<OrganizerEvent[]>(ORGANIZER_EVENTS);
  const [guests, setGuests] = useState<Guest[]>(GUESTS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [flash, setFlash] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);

  const needle = query.trim().toLowerCase();
  const visibleEvents = events.filter(
    (event) => !needle || `${event.title} ${event.room} ${event.status}`.toLowerCase().includes(needle),
  );
  const visibleGuests = guests.filter((guest) => {
    const event = events.find((item) => item.id === guest.eventId);
    return !needle || `${guest.name} ${guest.code} ${event?.title ?? ""}`.toLowerCase().includes(needle);
  });

  const seats = events.reduce((sum, event) => sum + event.filled, 0);
  const checked = events.reduce((sum, event) => sum + event.checked, 0);
  const revenue = events.reduce((sum, event) => sum + event.revenue, 0);
  const showRate = seats ? Math.round((checked / seats) * 100) : 0;
  const openEvent = events.find((event) => event.id === openId) ?? null;
  const liveEvent = events.find((event) => event.status === "Live") ?? events[0];
  const liveGuests = guests.filter((guest) => guest.eventId === liveEvent?.id);
  const arrivals = liveGuests.filter((guest) => guest.checkedIn).slice(0, 4);
  const openSeats = Math.max(liveEvent ? liveEvent.cap - liveEvent.filled : 0, 0);
  const drafts = events.filter((event) => event.status === "Draft").length;
  const fillPercent = liveEvent ? Math.min(100, Math.round((liveEvent.checked / Math.max(liveEvent.filled, 1)) * 100)) : 0;

  const bump = (id: string, step: 1 | -1) => {
    setEvents((list) =>
      list.map((event) =>
        event.id === id ? { ...event, checked: Math.max(0, Math.min(event.filled, event.checked + step)) } : event,
      ),
    );
  };

  const toggleGuest = (guest: Guest) => {
    setGuests((list) =>
      list.map((item) =>
        item.id === guest.id
          ? { ...item, checkedIn: !item.checkedIn, time: item.checkedIn ? "—" : clock() }
          : item,
      ),
    );
    bump(guest.eventId, guest.checkedIn ? -1 : 1);
  };

  const submitCode = () => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    const found = guests.find(
      (guest) => guest.code.toUpperCase() === clean || guest.code.toUpperCase() === `UNI-${clean}`,
    );

    if (found) {
      if (found.checkedIn) {
        setFlash({ kind: "warn", text: `${found.name} is already inside.` });
      } else {
        toggleGuest(found);
        setFlash({ kind: "ok", text: `${found.name} checked in.` });
      }
    } else if (liveEvent) {
      setGuests((list) => [
        {
          id: `walk-${clean}`,
          eventId: liveEvent.id,
          name: "Walk-in guest",
          code: clean,
          time: clock(),
          checkedIn: true,
        },
        ...list,
      ]);
      bump(liveEvent.id, 1);
      setFlash({ kind: "ok", text: `Walk-in ${clean} checked in.` });
    }
    setCode("");
  };

  const addEvent = (event: OrganizerEvent) => {
    setEvents((list) => [event, ...list]);
    setCreating(false);
    setTab("events");
  };

  return (
    <SpaceShell
      kind="organizer"
      onExit={onExit}
      nav={NAV}
      active={tab}
      onTab={(id) => {
        setTab(id as Tab);
        setQuery("");
        setFlash(null);
      }}
      search={{ value: query, onChange: setQuery, placeholder: "Find an event or guest" }}
    >
      {/* Page head */}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 px-1">
        <div className="space-rise">
          <Eyebrow>ACM Studio · Organizer account</Eyebrow>
          <h1 className="mt-3 text-[40px] font-medium leading-[0.98] tracking-[-0.05em] sm:text-[54px]">
            {tab === "overview" && (
              <>
                Good evening, <span className="space-display italic tracking-[-0.01em]">ACM.</span>
              </>
            )}
            {tab === "events" && "Your events."}
            {tab === "attendees" && "Who is coming."}
            {tab === "reports" && "The numbers."}
          </h1>
          <p className="mt-3 max-w-[500px] text-[13.5px] leading-[1.65] text-plum/55">
            {tab === "overview" &&
              `Doors open in 40 minutes. ${openSeats} seats are still open and ${liveGuests.filter((guest) => !guest.checkedIn).length} guests need a manual check-in.`}
            {tab === "events" && "Every event you run this term. Open one to see its room, takings and door."}
            {tab === "attendees" && "Search by name or ticket code. Mark people in as they reach the door."}
            {tab === "reports" && "Attendance and takings for this week, calculated from your live event data."}
          </p>
        </div>

        {(tab === "overview" || tab === "events") && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="space-rise group inline-flex cursor-pointer items-center gap-2 rounded-full border-none bg-plum py-2 pl-5 pr-2 text-[12.5px] font-semibold text-cream transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-wine active:scale-[0.98]"
            style={rise(90)}
          >
            Create event
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold text-plum transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px">
              <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M8 3v10M3 8h10" />
              </svg>
            </span>
          </button>
        )}
      </div>

      {/* Live split: photo command card + door terminal */}
      {tab === "overview" && (
        <div className="mt-8 grid items-stretch gap-5 lg:grid-cols-[1.45fr_1fr]">
          <section className="space-rise relative min-h-[330px] overflow-hidden rounded-[1.6rem] bg-plum" style={rise(140)}>
            {liveEvent && (
              <img src={liveEvent.image} alt="" className="space-photo absolute inset-0 h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(30,7,10,0.6)_0%,rgba(30,7,10,0.28)_30%,rgba(24,5,8,0.9)_62%,rgba(21,4,7,0.98)_100%)]" />

            <div className="relative flex h-full flex-col justify-between p-5 sm:p-7">
              <div className="flex items-start justify-between">
                <span className="flex items-center gap-2 rounded-full border border-gold/30 bg-plum/35 px-3 py-1.5 backdrop-blur-md">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
                  <span className="text-[9px] font-medium uppercase tracking-[0.22em] text-gold/90">Live now</span>
                </span>
                <div className="text-right text-cream/70">
                  <p className="text-[9px] uppercase tracking-[0.2em]">Doors</p>
                  <p className="mt-0.5 font-mono text-[12px]">{liveEvent?.when.split("·")[1]?.trim() ?? "6:30 PM"}</p>
                </div>
              </div>

              <div>
                <p className="text-[9px] uppercase tracking-[0.22em] text-cream/50">{liveEvent?.room}</p>
                <h2 className="space-display mt-1.5 max-w-[420px] text-[40px] leading-[0.94] text-cream sm:text-[52px]">
                  {liveEvent?.title}
                </h2>

                <div className="mt-5 grid max-w-[420px] grid-cols-3 gap-4">
                  <div>
                    <p className="text-[8.5px] uppercase tracking-[0.18em] text-cream/40">Inside</p>
                    <p className="mt-1 text-[28px] font-medium leading-none tracking-[-0.04em] text-cream tabular-nums">
                      {liveEvent?.checked ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[8.5px] uppercase tracking-[0.18em] text-cream/40">Reserved</p>
                    <p className="mt-1 text-[28px] font-medium leading-none tracking-[-0.04em] text-cream tabular-nums">
                      {liveEvent?.filled ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[8.5px] uppercase tracking-[0.18em] text-cream/40">Still open</p>
                    <p className="mt-1 text-[28px] font-medium leading-none tracking-[-0.04em] text-gold tabular-nums">
                      {openSeats}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="seat-meter is-gold flex-1 bg-cream/15">
                    <span style={{ width: `${fillPercent}%` }} />
                  </div>
                  <span className="text-[10.5px] tabular-nums text-cream/55">{fillPercent}% in</span>
                </div>
                <button
                  type="button"
                  onClick={() => liveEvent && setOpenId(liveEvent.id)}
                  className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full border border-cream/25 bg-cream/5 px-4 py-2 text-[11.5px] font-medium text-cream/90 backdrop-blur-md transition-colors hover:bg-cream/10"
                >
                  Open event sheet
                  <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" />
                  </svg>
                </button>
              </div>
            </div>
          </section>

          <div className="space-rise" style={rise(200)}>
            <DoorPanel
              liveEvent={liveEvent}
              arrivals={arrivals}
              code={code}
              flash={flash}
              onCode={setCode}
              onSubmit={submitCode}
            />
          </div>
        </div>
      )}

      {/* Numbers */}
      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Seats reserved", value: String(seats), note: "this term" },
          { label: "Checked in", value: String(checked), note: "at the door" },
          { label: "Show rate", value: `${showRate}%`, note: "of reserved" },
          { label: "Live events", value: String(events.filter((event) => event.status === "Live").length), note: "doors open" },
        ].map((stat, index) => (
          <div key={stat.label} className="space-card space-rise px-4 py-4" style={rise(240 + index * 50)}>
            <dt className="text-[9px] uppercase tracking-[0.18em] text-plum/40">{stat.label}</dt>
            <dd className="m-0 mt-2 text-[27px] font-medium leading-none tracking-[-0.045em] tabular-nums">
              {stat.value}
            </dd>
            <p className="mt-1.5 text-[10.5px] text-plum/35">{stat.note}</p>
          </div>
        ))}
      </dl>

      {tab === "overview" && (
        <div className="mt-9 grid items-start gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
          <section className="space-rise" style={rise(320)}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--space-line-strong)" }}>
              <div>
                <Eyebrow>Your slate</Eyebrow>
                <h2 className="mt-1.5 text-[22px] font-medium tracking-[-0.035em]">Running this week</h2>
              </div>
              <button
                type="button"
                onClick={() => setTab("events")}
                className="cursor-pointer border-none bg-transparent p-0 text-[11.5px] font-medium text-plum/50 underline decoration-plum/20 underline-offset-4 hover:text-plum"
              >
                All events
              </button>
            </div>

            <ul className="mt-4 list-none space-y-3 p-0">
              {visibleEvents.slice(0, 3).map((event) => (
                <li key={event.id}>
                  <EventRow event={event} onOpen={setOpenId} />
                </li>
              ))}
            </ul>

            <div className="mt-5 flex gap-3 rounded-[1.25rem] border border-[#dfcfae] bg-gold/25 p-4" style={{ background: "linear-gradient(120deg, rgba(243,225,173,0.45), rgba(251,247,238,0.6))" }}>
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-plum text-gold">
                <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                  <path d="M8 4v5M8 11.5v.5" />
                </svg>
              </span>
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#8a6431]">Needs attention</p>
                <p className="mt-1 text-[12.5px] leading-[1.65] text-plum/70">
                  {drafts > 0
                    ? `${drafts} draft ${drafts === 1 ? "event is" : "events are"} not published yet. Open it and publish when the room is ready.`
                    : "Ceramics Open Studio has no door volunteer yet. Assign one before Tuesday."}
                </p>
              </div>
            </div>
          </section>

          <aside className="flex flex-col gap-5">
            <div className="space-rise space-card relative overflow-hidden p-5" style={rise(380)}>
              <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-gold/40 blur-2xl" />
              <div className="flex items-baseline justify-between">
                <Eyebrow>Payouts</Eyebrow>
                <span className="rounded-full bg-plum/[0.06] px-2 py-0.5 text-[9.5px] font-medium text-plum/55">Paid Friday</span>
              </div>
              <p className="mt-3 text-[34px] font-medium leading-none tracking-[-0.05em] tabular-nums">{money(revenue)}</p>
              <p className="mt-1.5 text-[11px] text-plum/45">Week of 7 December · after platform fees</p>
              <div className="mt-5 space-y-2.5 border-t pt-4" style={{ borderColor: "var(--space-line)" }}>
                {visibleEvents.map((event) => (
                  <div key={event.id} className="flex items-baseline justify-between gap-3 text-[11.5px]">
                    <span className="truncate text-plum/55">{event.title}</span>
                    <span className="tabular-nums">{money(event.revenue)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 border-t pt-3 text-[10.5px] text-plum/40" style={{ borderColor: "var(--space-line)" }}>
                {events.length} events · {seats} tickets sold
              </p>
            </div>

            <div className="space-rise relative overflow-hidden rounded-[1.4rem] bg-plum p-5 text-cream" style={rise(440)}>
              <div className="pointer-events-none absolute -left-10 -top-12 h-32 w-32 rounded-full bg-gold/15 blur-2xl" />
              <p className="text-[9px] uppercase tracking-[0.2em] text-gold/80">Door tip</p>
              <p className="space-display mt-2 text-[22px] leading-[1.18]">
                Peak arrival is 12 minutes after doors. Keep one queue, two scanners.
              </p>
              <p className="mt-3 text-[10.5px] text-cream/45">From your last three events</p>
            </div>
          </aside>
        </div>
      )}

      {tab === "events" && (
        <section className="mt-9">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--space-line-strong)" }}>
            <div>
              <Eyebrow>Season 2026</Eyebrow>
              <h2 className="mt-1.5 text-[22px] font-medium tracking-[-0.035em]">
                {query ? `Matching “${query}”` : "All events"} · {visibleEvents.length}
              </h2>
            </div>
            <span className="pb-1 text-[11.5px] text-plum/40">Capacity updates live</span>
          </div>

          {visibleEvents.length === 0 ? (
            <p className="space-card mt-5 px-5 py-10 text-center text-[13px] text-plum/50">No events match that search.</p>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleEvents.map((event, index) => {
                const percent = Math.round((event.filled / event.cap) * 100);
                return (
                  <article
                    key={event.id}
                    className="event-card space-rise overflow-hidden rounded-[1.35rem] border bg-paper"
                    style={{ ...rise(140 + index * 60), borderColor: "var(--space-line)" }}
                  >
                    <div className="space-zoom relative h-[132px] overflow-hidden bg-plum">
                      <img src={event.image} alt="" className="space-photo h-full w-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-plum/70 via-transparent to-plum/15" />
                      <span
                        className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[8.5px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md ${
                          event.status === "Live"
                            ? "bg-gold text-plum"
                            : event.status === "Draft"
                              ? "border border-cream/35 bg-plum/40 text-cream/85"
                              : "border border-cream/25 bg-plum/35 text-cream/80"
                        }`}
                      >
                        {event.status}
                      </span>
                      <p className="absolute bottom-3 left-3 font-mono text-[9.5px] uppercase tracking-[0.1em] text-cream/70">
                        {event.when}
                      </p>
                    </div>

                    <div className="p-4">
                      <button
                        type="button"
                        onClick={() => setOpenId(event.id)}
                        className="cursor-pointer border-none bg-transparent p-0 text-left text-[15px] font-medium leading-tight tracking-[-0.02em] hover:text-wine"
                      >
                        {event.title}
                      </button>
                      <p className="mt-1 truncate text-[11.5px] text-plum/45">{event.room}</p>

                      <div className="mt-4 flex items-baseline justify-between text-[10.5px] text-plum/45">
                        <span className="tabular-nums">{event.filled} / {event.cap} seats</span>
                        <span className="tabular-nums">{percent}%</span>
                      </div>
                      <div className="seat-meter mt-2">
                        <span style={{ width: `${percent}%` }} />
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t pt-3" style={{ borderColor: "var(--space-line)" }}>
                        <span className="text-[11.5px] tabular-nums text-plum/55">{money(event.revenue)}</span>
                        <button
                          type="button"
                          onClick={() => setOpenId(event.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border bg-transparent px-3 py-1.5 text-[10.5px] font-medium text-plum/70 hover:border-plum/35 hover:text-plum"
                          style={{ borderColor: "var(--space-line-strong)" }}
                        >
                          Open
                          <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "attendees" && (
        <section className="mt-9">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--space-line-strong)" }}>
            <div>
              <Eyebrow>Guest list</Eyebrow>
              <h2 className="mt-1.5 text-[22px] font-medium tracking-[-0.035em]">All events · {visibleGuests.length}</h2>
            </div>
            <span className="pb-1 flex items-center gap-2 text-[11.5px] text-plum/40">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a67c4b]" />
              {visibleGuests.filter((guest) => guest.checkedIn).length} inside
            </span>
          </div>

          {visibleGuests.length === 0 ? (
            <p className="space-card mt-5 px-5 py-10 text-center text-[13px] text-plum/50">No guest matches that search.</p>
          ) : (
            <div className="bezel mt-5">
              <div className="bezel-core overflow-hidden">
                <div className="hidden grid-cols-[1fr_1fr_90px_110px] gap-4 border-b px-5 py-2.5 text-[9px] uppercase tracking-[0.16em] text-plum/35 sm:grid" style={{ borderColor: "var(--space-line)" }}>
                  <span>Guest</span>
                  <span>Event</span>
                  <span>Time</span>
                  <span className="text-right">Door</span>
                </div>
                <ul className="list-none p-0">
                  {visibleGuests.map((guest) => {
                    const event = events.find((item) => item.id === guest.eventId);
                    return (
                      <li
                        key={guest.id}
                        className="grid grid-cols-1 gap-3 border-b px-5 py-4 last:border-b-0 sm:grid-cols-[1fr_1fr_90px_110px] sm:items-center sm:gap-4"
                        style={{ borderColor: "var(--space-line)" }}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-plum/[0.07] text-[10px] font-semibold text-plum/70">
                            {initials(guest.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-medium">{guest.name}</p>
                            <p className="font-mono text-[10px] text-plum/40">{guest.code}</p>
                          </div>
                        </div>

                        <p className="truncate text-[11.5px] text-plum/50">
                          <span className="sm:hidden">{event?.title ?? "Event"} · </span>
                          <span className="hidden sm:inline">{event?.title ?? "Event"}</span>
                        </p>

                        <p className="text-[11px] tabular-nums text-plum/40">{guest.time}</p>

                        <div className="sm:text-right">
                          <button
                            type="button"
                            onClick={() => toggleGuest(guest)}
                            className={`w-fit cursor-pointer rounded-full border px-3 py-1.5 text-[10.5px] font-medium transition-colors sm:ml-auto ${
                              guest.checkedIn
                                ? "border-plum/15 bg-transparent text-plum/55 hover:border-plum/35"
                                : "border-plum bg-plum text-cream hover:bg-wine"
                            }`}
                          >
                            {guest.checkedIn ? "Checked in" : "Check in"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </section>
      )}

      {tab === "reports" && (
        <section className="mt-9 grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
          <div className="space-rise bezel" style={rise(140)}>
            <div className="bezel-core p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <Eyebrow>Attendance</Eyebrow>
                  <h2 className="mt-1.5 text-[19px] font-medium tracking-[-0.03em]">Checked in vs reserved</h2>
                </div>
                <span className="text-[10.5px] text-plum/40">{checked} of {seats} seats used</span>
              </div>

              <div className="mt-7 flex h-[190px] items-end gap-4 sm:gap-8">
                {visibleEvents.map((event, index) => {
                  const percent = Math.round((event.checked / Math.max(event.filled, 1)) * 100);
                  return (
                    <div key={event.id} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-[10.5px] font-medium tabular-nums text-plum/60">{percent}%</span>
                      <div className="relative flex w-full max-w-[132px] flex-1 items-end rounded-t-[0.65rem] bg-plum/[0.06] ring-1 ring-inset ring-plum/5">
                        <div
                          className="report-bar w-full rounded-t-[0.65rem]"
                          style={{ height: `${Math.max(percent, 4)}%`, "--bar-delay": `${index * 120}ms` } as CSSProperties}
                        />
                      </div>
                      <span className="max-w-[110px] truncate text-center text-[9.5px] uppercase tracking-[0.1em] text-plum/40">
                        {event.title.split(" ")[0]}
                      </span>
                    </div>
                  );
                })}
              </div>

              <ul className="mt-6 list-none border-t p-0" style={{ borderColor: "var(--space-line)" }}>
                {visibleEvents.map((event) => {
                  const percent = Math.round((event.checked / Math.max(event.filled, 1)) * 100);
                  return (
                    <li key={event.id} className="border-b py-4 last:border-b-0" style={{ borderColor: "var(--space-line)" }}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[12.5px] font-medium">{event.title}</p>
                        <p className="text-[10.5px] tabular-nums text-plum/45">
                          {event.checked} in · {event.filled} reserved
                        </p>
                      </div>
                      <div className="seat-meter mt-2.5">
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <p className="mt-1.5 text-[10px] text-plum/35">
                        {event.filled === 0 ? "No seats reserved yet" : `${percent}% of reserved seats used`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div className="space-rise space-card p-5" style={rise(220)}>
              <Eyebrow>Takings</Eyebrow>
              <p className="mt-3 text-[34px] font-medium leading-none tracking-[-0.05em] tabular-nums">{money(revenue)}</p>
              <p className="mt-1.5 text-[11px] text-plum/45">This week, after platform fees</p>
              <ul className="mt-5 list-none space-y-3 border-t p-0 pt-4" style={{ borderColor: "var(--space-line)" }}>
                {visibleEvents.map((event) => (
                  <li key={event.id} className="flex items-baseline justify-between gap-3 text-[11.5px]">
                    <span className="truncate text-plum/55">{event.title}</span>
                    <span className="tabular-nums">{money(event.revenue)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-rise relative overflow-hidden rounded-[1.4rem] bg-plum p-5 text-cream" style={rise(300)}>
              <div className="pointer-events-none absolute -right-12 -bottom-12 h-36 w-36 rounded-full bg-gold/15 blur-2xl" />
              <p className="text-[9px] uppercase tracking-[0.2em] text-gold/80">Read this</p>
              <p className="space-display mt-2 text-[23px] leading-[1.16]">
                Free events fill faster, but paid seats show up.
              </p>
              <p className="mt-3 text-[10.5px] text-cream/45">Ceramics is your strongest show rate this term.</p>
            </div>
          </div>
        </section>
      )}

      {/* Event sheet */}
      {openEvent && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-plum/55 px-0 backdrop-blur-[3px] sm:items-center sm:px-5"
          onClick={() => setOpenId(null)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="organizer-event-title"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-t-[1.6rem] bg-paper shadow-[0_40px_100px_rgba(24,5,8,0.5)] sm:rounded-[1.6rem]"
          >
            <div className="relative h-[180px] overflow-hidden">
              <img src={openEvent.image} alt="" className="space-photo h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-plum/85 via-plum/20 to-transparent" />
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
                <p className="text-[9px] uppercase tracking-[0.22em] text-gold/90">{openEvent.status}</p>
                <h2 id="organizer-event-title" className="space-display mt-1.5 text-[34px] leading-[0.98] text-cream">
                  {openEvent.title}
                </h2>
                <p className="mt-1 text-[11.5px] text-cream/65">{openEvent.when} · {openEvent.room}</p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-baseline justify-between text-[11.5px]">
                <span className="tabular-nums text-plum/50">{openEvent.filled} / {openEvent.cap} seats</span>
                <span className="tabular-nums text-plum/35">{Math.round((openEvent.filled / openEvent.cap) * 100)}%</span>
              </div>
              <div className="seat-meter mt-2">
                <span style={{ width: `${Math.round((openEvent.filled / openEvent.cap) * 100)}%` }} />
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-t pt-4 text-[12.5px]" style={{ borderColor: "var(--space-line)" }}>
                <div>
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-plum/35">Checked in</dt>
                  <dd className="mt-1 m-0 tabular-nums">{openEvent.checked}</dd>
                </div>
                <div>
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-plum/35">Takings</dt>
                  <dd className="mt-1 m-0 tabular-nums">{money(openEvent.revenue)}</dd>
                </div>
              </dl>

              <div className="mt-6 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpenId(null);
                    setTab("attendees");
                  }}
                  className="flex-1 cursor-pointer rounded-full border-none bg-plum px-4 py-3 text-[13px] font-medium text-cream hover:bg-wine"
                >
                  See guest list
                </button>
                {openEvent.status === "Draft" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEvents((list) =>
                        list.map((item) => (item.id === openEvent.id ? { ...item, status: "Published" } : item)),
                      );
                      setOpenId(null);
                    }}
                    className="cursor-pointer rounded-full border bg-transparent px-4 py-3 text-[13px] font-medium text-plum/70 hover:bg-plum/5"
                    style={{ borderColor: "var(--space-line-strong)" }}
                  >
                    Publish
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {creating && <CreateEvent onCreate={addEvent} onClose={() => setCreating(false)} />}
    </SpaceShell>
  );
}

function EventRow({ event, onOpen }: { event: OrganizerEvent; onOpen: (id: string) => void }) {
  const percent = Math.round((event.filled / event.cap) * 100);
  return (
    <div className="event-row grid grid-cols-[84px_1fr] items-center gap-4 rounded-[1.25rem] border bg-paper p-2.5 sm:grid-cols-[116px_1fr_130px_auto] sm:gap-4" style={{ borderColor: "var(--space-line)" }}>
      <button
        type="button"
        onClick={() => onOpen(event.id)}
        className="space-zoom relative h-[76px] cursor-pointer overflow-hidden rounded-[0.85rem] border-none bg-plum p-0 sm:h-[80px]"
        aria-label={`Open ${event.title}`}
      >
        <img src={event.image} alt="" className="space-photo h-full w-full object-cover" />
        <span className="absolute inset-0 bg-gradient-to-t from-plum/40 to-transparent" />
        <span
          className={`absolute left-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[7.5px] font-semibold uppercase tracking-[0.12em] ${
            event.status === "Live" ? "bg-gold text-plum" : "border border-cream/30 bg-plum/40 text-cream/85"
          }`}
        >
          {event.status}
        </span>
      </button>

      <div className="min-w-0">
        <button
          type="button"
          onClick={() => onOpen(event.id)}
          className="cursor-pointer border-none bg-transparent p-0 text-left text-[14px] font-medium tracking-[-0.02em] hover:text-wine"
        >
          {event.title}
        </button>
        <p className="mt-0.5 truncate text-[11px] text-plum/50">{event.when}</p>
        <p className="mt-0.5 truncate text-[11px] text-plum/40">{event.room}</p>
      </div>

      <div className="col-start-2 sm:col-start-3">
        <div className="flex items-baseline justify-between text-[10px] text-plum/40">
          <span className="tabular-nums">{event.filled} / {event.cap}</span>
          <span className="tabular-nums">{percent}%</span>
        </div>
        <div className="seat-meter mt-1.5">
          <span style={{ width: `${percent}%` }} />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpen(event.id)}
        className="col-start-2 w-fit cursor-pointer rounded-full border bg-transparent px-3 py-1.5 text-[10.5px] font-medium text-plum/70 transition-colors hover:border-plum/35 hover:text-plum sm:col-start-4"
        style={{ borderColor: "var(--space-line-strong)" }}
      >
        Open
      </button>
    </div>
  );
}

function DoorPanel({
  liveEvent,
  arrivals,
  code,
  flash,
  onCode,
  onSubmit,
}: {
  liveEvent?: OrganizerEvent;
  arrivals: Guest[];
  code: string;
  flash: { kind: "ok" | "warn"; text: string } | null;
  onCode: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-[1.6rem] bg-plum text-cream shadow-[0_30px_70px_-40px_rgba(43,10,13,0.9)]">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(243,225,173,0.18),transparent_60%)]" />

      <div className="relative p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[9px] uppercase tracking-[0.22em] text-gold/75">Door terminal</p>
            <h2 className="mt-1 text-[15px] font-medium">Check-in</h2>
          </div>
          <span className="flex items-center gap-1.5 rounded-full border border-gold/25 px-2.5 py-1 text-[8.5px] uppercase tracking-[0.16em] text-gold/85">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
            Live
          </span>
        </div>
        <p className="mt-2 text-[11.5px] leading-[1.55] text-cream/50">
          {liveEvent ? `${liveEvent.title} · ${liveEvent.room.split(",")[0]}` : "No live event right now"}
        </p>

        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <label htmlFor="door-code" className="mb-1.5 block text-[8.5px] uppercase tracking-[0.18em] text-cream/40">
            Ticket code
          </label>
          <div className="flex gap-2">
            <input
              id="door-code"
              type="text"
              value={code}
              onChange={(event) => onCode(event.target.value)}
              placeholder="UNI-1F77"
              className="min-w-0 flex-1 rounded-[0.7rem] border border-cream/15 bg-cream/[0.08] px-3.5 py-2.5 font-mono text-[12px] text-cream placeholder:text-cream/30 focus:border-gold/50 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-[0.7rem] border-none bg-gold px-3.5 py-2.5 text-[11.5px] font-semibold text-plum transition-colors hover:bg-gold-soft"
            >
              Check in
            </button>
          </div>
        </form>

        {flash && (
          <p className={`mt-2.5 text-[11px] ${flash.kind === "ok" ? "text-gold/90" : "text-[#eda6a6]"}`} role="status">
            {flash.text}
          </p>
        )}
      </div>

      <div className="relative mt-auto border-t border-cream/10 px-5 py-4">
        <p className="text-[8.5px] uppercase tracking-[0.18em] text-cream/40">Latest arrivals</p>
        {arrivals.length === 0 ? (
          <p className="mt-3 text-[11px] text-cream/40">No one is inside yet.</p>
        ) : (
          <ul className="mt-3 list-none space-y-2.5 p-0">
            {arrivals.map((guest) => (
              <li key={guest.id} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gold/25 text-[9px] text-gold">
                  ✓
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px]">{guest.name}</p>
                  <p className="font-mono text-[9px] text-cream/30">{guest.code}</p>
                </div>
                <span className="text-[10px] tabular-nums text-cream/45">{guest.time}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3.5 border-t border-cream/10 pt-3 text-[10px] leading-[1.5] text-cream/40">
          {liveEvent
            ? `${liveEvent.checked} of ${liveEvent.filled} guests are inside. ${Math.max(liveEvent.cap - liveEvent.filled, 0)} seats still open.`
            : "Create an event to open the door list."}
        </p>
      </div>
    </div>
  );
}

function CreateEvent({
  onCreate,
  onClose,
}: {
  onCreate: (event: OrganizerEvent) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("Sat 19 Dec");
  const [time, setTime] = useState("6:00 PM");
  const [room, setRoom] = useState("");
  const [cap, setCap] = useState("80");

  const valid = title.trim().length > 1;

  const submit = () => {
    if (!valid) return;
    const capacity = Math.max(1, Number(cap) || 1);
    const id = `event-${Date.now()}`;
    onCreate({
      id,
      title: title.trim(),
      when: `${date} · ${time}`,
      room: room.trim() || "Venue to confirm",
      filled: 0,
      cap: capacity,
      checked: 0,
      status: "Draft",
      revenue: 0,
      image: "/events/founders.jpg",
    });
  };

  const field =
    "w-full rounded-[0.7rem] border bg-[#f6efe1] px-3.5 py-2.5 text-[12.5px] text-plum placeholder:text-plum/30 transition-colors focus:border-plum/40 focus:bg-paper focus:outline-none";

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-plum/55 px-0 backdrop-blur-[3px] sm:items-center sm:px-5" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-event-title"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[92vh] w-full max-w-[480px] overflow-y-auto rounded-t-[1.6rem] bg-paper p-6 shadow-[0_40px_100px_rgba(24,5,8,0.5)] sm:rounded-[1.6rem]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] uppercase tracking-[0.22em] text-[#9a7040]">New listing</p>
            <h2 id="create-event-title" className="space-display mt-1.5 text-[34px] leading-[0.98]">
              Create an event.
            </h2>
            <p className="mt-1.5 text-[11.5px] text-plum/45">It starts as a draft. Publish when the room is ready.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-transparent text-plum/60 hover:bg-plum/5 hover:text-plum"
            style={{ borderColor: "var(--space-line-strong)" }}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <form
          className="mt-5 flex flex-col gap-3.5"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div>
            <label htmlFor="new-title" className="mb-1.5 block text-[11px] font-medium text-plum/70">Event name</label>
            <input id="new-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Zine fair and swap" className={field} style={{ borderColor: "var(--space-line)" }} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-date" className="mb-1.5 block text-[11px] font-medium text-plum/70">Date</label>
              <input id="new-date" value={date} onChange={(event) => setDate(event.target.value)} className={field} style={{ borderColor: "var(--space-line)" }} />
            </div>
            <div>
              <label htmlFor="new-time" className="mb-1.5 block text-[11px] font-medium text-plum/70">Time</label>
              <input id="new-time" value={time} onChange={(event) => setTime(event.target.value)} className={field} style={{ borderColor: "var(--space-line)" }} />
            </div>
          </div>

          <div>
            <label htmlFor="new-room" className="mb-1.5 block text-[11px] font-medium text-plum/70">Venue</label>
            <input id="new-room" value={room} onChange={(event) => setRoom(event.target.value)} placeholder="The Foundry, Studio 204" className={field} style={{ borderColor: "var(--space-line)" }} />
          </div>

          <div>
            <label htmlFor="new-cap" className="mb-1.5 block text-[11px] font-medium text-plum/70">Capacity</label>
            <input id="new-cap" type="number" min="1" value={cap} onChange={(event) => setCap(event.target.value)} className={field} style={{ borderColor: "var(--space-line)" }} />
          </div>

          <div className="mt-1 flex gap-2">
            <button
              type="submit"
              disabled={!valid}
              className="flex-1 cursor-pointer rounded-full border-none bg-plum px-4 py-3 text-[12.5px] font-medium text-cream transition-colors hover:bg-wine disabled:cursor-not-allowed disabled:opacity-40"
            >
              Create draft
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full border bg-transparent px-4 py-3 text-[12.5px] font-medium text-plum/65 hover:bg-plum/5"
              style={{ borderColor: "var(--space-line-strong)" }}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

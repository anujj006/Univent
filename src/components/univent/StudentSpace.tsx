import { useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import SpaceShell from "./SpaceShell";
import type { NavItem } from "./SpaceShell";
import { CLUBS, STUDENT_EVENTS } from "./space-data";
import type { Club, StudentEvent } from "./space-data";

type Props = {
  onExit: () => void;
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
const OFFSET = 1; // 1 December 2026 is a Tuesday.

const rise = (delay: number) => ({ "--rise-delay": `${delay}ms` }) as CSSProperties;

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" />
    </svg>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#9a7040]">{children}</p>
  );
}

const HERO = STUDENT_EVENTS[0];

export default function StudentSpace({ onExit }: Props) {
  const [tab, setTab] = useState<Tab>("discover");
  const [query, setQuery] = useState("");
  const [joined, setJoined] = useState<string[]>(["design-after-dark"]);
  const [followed, setFollowed] = useState<string[]>(CLUBS.map((club) => club.id));
  const [day, setDay] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const match = (event: StudentEvent) =>
    !needle ||
    `${event.title} ${event.host} ${event.venue} ${event.category}`.toLowerCase().includes(needle);

  const events = useMemo(() => STUDENT_EVENTS.filter(match), [needle]);
  const tickets = useMemo(
    () => STUDENT_EVENTS.filter((event) => joined.includes(event.id)).sort((a, b) => a.iso.localeCompare(b.iso)),
    [joined],
  );
  const clubs = useMemo(
    () => CLUBS.filter((club) => !needle || `${club.name} ${club.kind}`.toLowerCase().includes(needle)),
    [needle],
  );

  const openEvent = STUDENT_EVENTS.find((event) => event.id === openId) ?? null;
  const list = tab === "calendar" && day ? StudentEventsOn(day) : events;
  const heroJoined = joined.includes(HERO.id);

  const reserve = (id: string) => {
    setJoined((list) => (list.includes(id) ? list : [...list, id]));
    setOpenId(null);
    setTab("tickets");
  };

  const cancel = (id: string) => {
    setJoined((list) => list.filter((item) => item !== id));
    setOpenId(null);
  };

  const toggleClub = (id: string) => {
    setFollowed((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
  };

  return (
    <SpaceShell
      kind="student"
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
            {tab === "calendar" ? "December 2026" : "Sunday, 13 December · Fall term, week 14"}
          </Eyebrow>
          <h1 className="mt-3 text-[40px] font-medium leading-[0.98] tracking-[-0.05em] sm:text-[54px]">
            {tab === "discover" && (
              <>
                Good evening, <span className="space-display italic tracking-[-0.01em]">Ada.</span>
              </>
            )}
            {tab === "tickets" && "Your tickets."}
            {tab === "clubs" && "Your people."}
            {tab === "calendar" && "This month."}
          </h1>
          <p className="mt-3 max-w-[470px] text-[13.5px] leading-[1.65] text-plum/55">
            {tab === "discover" && "Two clubs posted something new. Your seat for Design After Dark is saved."}
            {tab === "tickets" && "Every pass you hold, ready at the door. Show the code and walk in."}
            {tab === "clubs" && "Follow the clubs you care about and their events land in your week."}
            {tab === "calendar" && "Pick a day to see what is on. Events you joined are marked."}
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

      {(tab === "discover" || tab === "calendar") && (
        <>
          {/* Feature */}
          {tab === "discover" && (
          <section className="space-rise mt-8" style={rise(140)}>
            <div className="bezel">
              <div className="relative overflow-hidden rounded-[calc(2rem-8px)] bg-plum">
                <img
                  src={HERO.image}
                  alt="Students building at a late-night studio session"
                  className="space-photo h-[440px] w-full object-cover sm:h-[460px]"
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(33,7,10,0.25)_0%,rgba(33,7,10,0.05)_35%,rgba(28,6,9,0.85)_78%,rgba(24,5,8,0.96)_100%)]" />
                <div className="space-haze pointer-events-none absolute -right-24 top-1/3 h-[320px] w-[320px] rounded-full bg-[radial-gradient(circle,rgba(243,225,173,0.28),transparent_65%)] blur-2xl" />

                <div className="absolute inset-x-0 top-0 flex items-start justify-between p-5 sm:p-6">
                  <span className="flex items-center gap-2 rounded-full border border-cream/25 bg-plum/30 px-3 py-1.5 backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                    <span className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-cream/85">Featured tonight</span>
                  </span>
                  <div className="hidden text-right text-cream sm:block">
                    <p className="space-display text-[38px] leading-none tracking-[-0.02em]">18</p>
                    <p className="mt-1 text-[9px] uppercase tracking-[0.24em] text-cream/55">December</p>
                  </div>
                </div>

                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                    <div className="max-w-[540px]">
                      <p className="text-[9.5px] uppercase tracking-[0.22em] text-gold/85">
                        {HERO.category} · Doors {HERO.time}
                      </p>
                      <h2 className="space-display mt-2 text-[42px] leading-[0.92] text-cream sm:text-[62px]">
                        {HERO.title}
                      </h2>
                      <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-cream/65">
                        <span>{HERO.host}</span>
                        <span className="h-[3px] w-[3px] rounded-full bg-cream/35" />
                        <span>{HERO.venue}</span>
                        <span className="h-[3px] w-[3px] rounded-full bg-cream/35" />
                        <span>{HERO.price}</span>
                      </p>

                      <div className="mt-5 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => (heroJoined ? setTab("tickets") : reserve(HERO.id))}
                          className="group inline-flex cursor-pointer items-center gap-2 rounded-full border-none bg-gold py-2 pl-5 pr-2 text-[12.5px] font-semibold text-plum transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-gold-soft active:scale-[0.98]"
                        >
                          {heroJoined ? "View your pass" : "Reserve a seat"}
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-plum text-gold transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px">
                            <Arrow />
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenId(HERO.id)}
                          className="cursor-pointer rounded-full border border-cream/25 bg-cream/5 px-4 py-2.5 text-[12.5px] font-medium text-cream/85 backdrop-blur-md transition-colors hover:bg-cream/10 hover:text-cream"
                        >
                          Event details
                        </button>
                      </div>
                    </div>

                    <div className="w-full max-w-[230px] rounded-[1.1rem] border border-cream/15 bg-plum/25 p-4 backdrop-blur-md">
                      <div className="flex items-baseline justify-between text-cream/60">
                        <span className="text-[9.5px] uppercase tracking-[0.18em]">Seats</span>
                        <span className="text-[11px] tabular-nums">{HERO.seats}</span>
                      </div>
                      <div className="seat-meter is-gold mt-2.5 bg-cream/15">
                        <span style={{ width: "83%" }} />
                      </div>
                      <p className="mt-3 text-[11px] leading-[1.5] text-cream/55">
                        212 of 240 seats taken. Holds release 24 hours before doors.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
          )}

          {/* Main split */}
          <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
            <section className="space-rise" style={rise(220)}>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--space-line-strong)" }}>
                <div>
                  <Eyebrow>{tab === "calendar" ? (day ? "Filtered day" : "December") : "The week ahead"}</Eyebrow>
                  <h2 className="mt-1.5 text-[22px] font-medium tracking-[-0.035em]">
                    {tab === "calendar" ? (day ? `On ${day} December` : "Every event in December") : "This week on campus"}
                  </h2>
                </div>
                <span className="pb-1 text-[11.5px] tabular-nums text-plum/40">{list.length} events</span>
              </div>

              {list.length === 0 ? (
                <div className="space-card mt-5 px-6 py-12 text-center">
                  <p className="space-display text-[24px]">Nothing here yet.</p>
                  <p className="mt-1 text-[12.5px] text-plum/50">
                    {needle ? "Try a different search." : "Pick another day, or clear the filter."}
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
                          onClick={() => (joined.includes(event.id) ? setTab("tickets") : reserve(event.id))}
                          className={`col-start-2 mt-2 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-[11.5px] font-medium transition-colors sm:col-start-3 sm:mt-0 ${
                            joined.includes(event.id)
                              ? "border border-plum/15 bg-transparent text-plum/70 hover:bg-plum/5"
                              : "border-none bg-plum text-cream hover:bg-wine"
                          }`}
                        >
                          {joined.includes(event.id) ? "Pass" : "Reserve"}
                          <Arrow />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {tab === "calendar" && <Calendar day={day} onDay={setDay} />}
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
                  <PassCard event={tickets[0]} onView={() => setTab("tickets")} onCancel={() => cancel(tickets[0].id)} />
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
                <ul className="mt-4 list-none space-y-3 p-0">
                  {CLUBS.filter((club) => followed.includes(club.id)).slice(0, 4).map((club) => (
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
                  <PassCard event={event} onView={() => setOpenId(event.id)} onCancel={() => cancel(event.id)} full />
                </div>
              ))}
            </div>
          )}
            <p className="mt-6 px-1 text-[11px] text-plum/40">
              Screens at maximum brightness help the door scanner. Codes are single use.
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
              <Eyebrow>Ticket policy</Eyebrow>
              <dl className="mt-4 space-y-3 text-[11.5px]">
                <div className="flex justify-between gap-4 border-b pb-3" style={{ borderColor: "var(--space-line)" }}>
                  <dt className="text-plum/45">Holds release</dt>
                  <dd className="m-0 text-right">24 hours before doors</dd>
                </div>
                <div className="flex justify-between gap-4 border-b pb-3" style={{ borderColor: "var(--space-line)" }}>
                  <dt className="text-plum/45">Transfer</dt>
                  <dd className="m-0 text-right">Free, up to 2 hours before</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-plum/45">Refund</dt>
                  <dd className="m-0 text-right">Paid events, 48 hours</dd>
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
            <span className="pb-1 text-[11.5px] text-plum/40">{clubs.length} of {CLUBS.length}</span>
          </div>

          {clubs.length === 0 ? (
            <p className="space-card mt-5 px-5 py-10 text-center text-[13px] text-plum/50">No clubs match that search.</p>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {clubs.map((club, index) => (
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
        </section>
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
                  <dd className="mt-1 m-0">{openEvent.weekday} {openEvent.day} Dec · {openEvent.time}</dd>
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
                      onClick={() => cancel(openEvent.id)}
                      className="cursor-pointer rounded-full border bg-transparent px-4 py-3 text-[13px] font-medium text-plum/65 hover:bg-plum/5"
                      style={{ borderColor: "var(--space-line-strong)" }}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => reserve(openEvent.id)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-none bg-plum px-4 py-3 text-[13px] font-medium text-cream hover:bg-wine"
                  >
                    Reserve a seat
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

function StudentEventsOn(day: string | null) {
  if (!day) return [];
  return STUDENT_EVENTS.filter((event) => event.iso === `2026-12-${String(day).padStart(2, "0")}`);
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
          <p className="mt-1">{event.weekday} {event.day} Dec</p>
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
          <p className="text-[8.5px] uppercase tracking-[0.16em] text-cream/40">Ticket code</p>
          <p className="mt-1 font-mono text-[13.5px] tracking-[0.06em]">{event.code}</p>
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

function Calendar({ day, onDay }: { day: string | null; onDay: (value: string | null) => void }) {
  return (
    <div className="bezel mt-8">
      <div className="bezel-core p-5">
        <div className="flex items-center justify-between">
          <div>
            <Eyebrow>Month view</Eyebrow>
            <h2 className="mt-1 text-[19px] font-medium tracking-[-0.03em]">December 2026</h2>
          </div>
          {day && (
            <button
              type="button"
              onClick={() => onDay(null)}
              className="cursor-pointer rounded-full border bg-transparent px-3 py-1.5 text-[10.5px] text-plum/55 hover:text-plum"
              style={{ borderColor: "var(--space-line-strong)" }}
            >
              Clear day
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[9px] uppercase tracking-[0.14em] text-plum/35">
          {WEEKDAYS.map((label) => (
            <span key={label} className="pb-1">{label}</span>
          ))}
        </div>
                        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {Array.from({ length: OFFSET }).map((_, index) => (
            <span key={`blank-${index}`} />
          ))}
          {Array.from({ length: 31 }, (_, index) => index + 1).map((date) => {
            const dayList = StudentEventsOn(String(date));
            const selected = day === String(date);
            return (
              <button
                key={date}
                type="button"
                onClick={() => onDay(selected ? null : String(date))}
                aria-label={`${date} December, ${dayList.length} events`}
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
        <p className="mt-4 text-[11px] text-plum/40">Dots mark days with something on. Select a day to filter the list above.</p>
      </div>
    </div>
  );
}

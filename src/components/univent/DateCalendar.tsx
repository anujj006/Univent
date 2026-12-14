import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";

/**
 * Single-date calendar for the create-event card.
 * Monday first, roving tabindex, arrow/Home/End/PageUp/PageDown keys,
 * and a small slide on month change. Styled by space.css.
 */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function sameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function fromKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function shiftMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function buildGrid(month: Date) {
  const first = monthStart(month);
  const leading = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - leading);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

type Props = {
  selected: Date;
  onSelect: (date: Date) => void;
  disabled?: (date: Date) => boolean;
  className?: string;
};

export default function DateCalendar({ selected, onSelect, disabled, className }: Props) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [month, setMonth] = useState(() => monthStart(selected));
  const [direction, setDirection] = useState(1);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const pendingFocus = useRef<Date | null>(null);

  useEffect(() => {
    setMonth((current) => (sameMonth(current, selected) ? current : monthStart(selected)));
  }, [selected]);

  useEffect(() => {
    if (!pendingFocus.current) return;
    const key = dayKey(pendingFocus.current);
    pendingFocus.current = null;
    gridRef.current?.querySelector<HTMLElement>(`[data-day="${key}"]`)?.focus();
  }, [month]);

  function changeMonth(next: Date, step: number) {
    setDirection(step);
    setMonth(next);
  }

  function isDayDisabled(date: Date) {
    return disabled?.(date) ?? false;
  }

  function pick(date: Date) {
    if (isDayDisabled(date)) return;
    onSelect(date);
    if (!sameMonth(date, month)) {
      changeMonth(monthStart(date), date < month ? -1 : 1);
    }
  }

  const focusable = sameMonth(selected, month)
    ? selected
    : sameMonth(today, month)
      ? today
      : monthStart(month);

  const weeks = useMemo(() => {
    const grid = buildGrid(month);
    return Array.from({ length: 6 }, (_, row) => grid.slice(row * 7, row * 7 + 7));
  }, [month]);

  const monthLabel = `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    const key = target.dataset.day;
    if (!key) return;
    const current = fromKey(key);
    const deltas: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let next: Date | undefined;

    if (event.key in deltas) {
      next = new Date(current);
      next.setDate(next.getDate() + deltas[event.key]);
    } else if (event.key === "Home" || event.key === "End") {
      next = new Date(current);
      const weekday = (next.getDay() + 6) % 7;
      next.setDate(next.getDate() + (event.key === "Home" ? -weekday : 6 - weekday));
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      const targetMonth = current.getMonth() + (event.key === "PageUp" ? -1 : 1);
      next = new Date(current.getFullYear(), targetMonth, 1);
      const daysInTarget = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
      next.setDate(Math.min(current.getDate(), daysInTarget));
    }

    if (!next) return;
    event.preventDefault();

    if (!sameMonth(next, month)) {
      pendingFocus.current = next;
      changeMonth(monthStart(next), next < month ? -1 : 1);
      return;
    }
    gridRef.current?.querySelector<HTMLElement>(`[data-day="${dayKey(next)}"]`)?.focus();
  }

  return (
    <div className={`cal-tray ${className ?? ""}`}>
      <div className="cal-panel">
        <div className="cal-head">
          <button
            type="button"
            className="cal-nav"
            aria-label="Previous month"
            onClick={() => changeMonth(shiftMonths(month, -1), -1)}
          >
            <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M7.5 2.5L4 6l3.5 3.5" />
            </svg>
          </button>
          <p className="cal-title space-display" aria-live="polite">
            {MONTHS[month.getMonth()]} <span>{month.getFullYear()}</span>
          </p>
          <button
            type="button"
            className="cal-nav"
            aria-label="Next month"
            onClick={() => changeMonth(shiftMonths(month, 1), 1)}
          >
            <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4.5 2.5L8 6l-3.5 3.5" />
            </svg>
          </button>
        </div>

        <div className="cal-weekdays" aria-hidden="true">
          {WEEKDAYS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>

        <div
          key={`${month.getFullYear()}-${month.getMonth()}`}
          className="cal-slide"
          style={{ "--cal-dir": direction } as CSSProperties}
        >
          <div ref={gridRef} role="grid" aria-label={monthLabel} className="cal-grid" onKeyDown={handleKeyDown}>
            {weeks.map((week, weekIndex) => (
              <div key={weekIndex} role="row" className="contents">
                {week.map((date) => {
                  const outside = !sameMonth(date, month);
                  const selectedDay = sameDay(date, selected);
                  const todayDay = sameDay(date, today);
                  const unavailable = isDayDisabled(date);
                  return (
                    <div key={dayKey(date)} role="gridcell" aria-selected={selectedDay || undefined}>
                      <button
                        type="button"
                        data-day={dayKey(date)}
                        aria-label={date.toDateString()}
                        aria-current={todayDay ? "date" : undefined}
                        tabIndex={sameDay(date, focusable) ? 0 : -1}
                        disabled={unavailable}
                        onClick={() => pick(date)}
                        className={[
                          "cal-day",
                          outside ? "is-outside" : "",
                          todayDay ? "is-today" : "",
                          selectedDay ? "is-selected" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {date.getDate()}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import DateCalendar from "./DateCalendar";

type Props = {
  selected: Date;
  onSelect: (date: Date) => void;
  minDate?: Date;
};

const PANEL_WIDTH = 338;
const PANEL_HEIGHT = 330;

/**
 * Date field with a small calendar popover, as in the reference asset.
 * The panel is fixed to the window so the scrolling card cannot clip it.
 */
export default function DatePicker({ selected, onSelect, minDate }: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
    const roomBelow = window.innerHeight - rect.bottom;
    const top = roomBelow < PANEL_HEIGHT + 16
      ? Math.max(12, rect.top - PANEL_HEIGHT - 8)
      : rect.bottom + 8;
    setPos({ top, left });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Close only this panel. The app also listens for Escape on window.
      event.stopPropagation();
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    };
    const close = () => setOpen(false);

    document.addEventListener("mousedown", onPointerDown);
    // Capture, so the open panel takes Escape before the card and the app.
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>(".cal-day.is-selected")?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        id="new-date"
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="create-field date-trigger"
      >
        <span className="tabular-nums">
          {selected.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
        </span>
        <svg
          className={`date-chevron ${open ? "is-open" : ""}`}
          viewBox="0 0 12 12"
          width="11"
          height="11"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M3 4.5L6 7.5L9 4.5" />
        </svg>
      </button>

      {open && pos &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Choose a date"
            className="date-pop"
            style={{ top: pos.top, left: pos.left }}
          >
            <DateCalendar
              selected={selected}
              onSelect={(date) => {
                onSelect(date);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              disabled={(date) => (minDate ? date < minDate : false)}
            />
          </div>,
          document.body,
        )}
    </>
  );
}

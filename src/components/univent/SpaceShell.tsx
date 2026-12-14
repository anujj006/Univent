import type { ReactNode } from "react";
import "./space.css";

type Kind = "student" | "organizer";

export type NavItem = { id: string; label: string };

type Props = {
  kind: Kind;
  onExit: () => void;
  nav: NavItem[];
  active: string;
  onTab: (id: string) => void;
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
  };
  userName?: string;
  children: ReactNode;
};

const LABEL: Record<Kind, string> = {
  student: "Student space",
  organizer: "Organizer space",
};

const initials = (name?: string) =>
  name
    ? name
        .split(" ")
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

export default function SpaceShell({ kind, onExit, nav, active, onTab, search, userName, children }: Props) {
  const accountName = userName || (kind === "student" ? "Ada Lovelace" : "ACM Studio");
  return (
    <div className="space relative min-h-screen w-full font-sans">
      <div className="space-grain" aria-hidden="true" />

      {/* Floating glass bar, detached from the top edge. */}
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-5 sm:pt-4">
        <div
          className="mx-auto flex w-full max-w-[1200px] items-center gap-4 rounded-[1.4rem] border border-white/50 px-3 py-2.5 backdrop-blur-xl"
          style={{
            background: "rgba(251,247,238,0.82)",
            borderColor: "rgba(214,198,171,0.55)",
            boxShadow: "0 14px 40px -28px rgba(43,10,13,0.55), inset 0 1px 0 rgba(255,255,255,0.8)",
          }}
        >
          <button
            type="button"
            onClick={onExit}
            className="flex shrink-0 cursor-pointer items-center gap-2.5 border-none bg-transparent p-0 text-plum"
            aria-label="Back to the univent site"
          >
            <span className="flex h-8 w-9 items-center justify-center rounded-[0.55rem] border border-plum/15 bg-paper">
              <svg viewBox="0 0 28 22" fill="none" aria-hidden="true" className="h-[15px] w-[20px]">
                <rect x="1" y="1.3" width="26" height="19.4" rx="4" stroke="currentColor" strokeWidth="1.5" />
                <path d="M1.5 7h25" stroke="currentColor" strokeWidth="1.5" />
                <path d="M9 7v13.3" stroke="currentColor" strokeWidth="1.5" />
                <path d="M14.2 12.3h7.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />
              </svg>
            </span>
            <span className="text-[18px] font-semibold leading-none tracking-[-0.035em]">univent</span>
          </button>

          <span className="hidden h-5 w-px shrink-0 lg:block" style={{ background: "var(--space-line-strong)" }} />

          <nav className="hidden items-center gap-0.5 rounded-full border border-plum/10 bg-plum/[0.03] p-1 md:flex" aria-label="Space">
            {nav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTab(item.id)}
                aria-current={active === item.id ? "page" : undefined}
                className={`nav-tab cursor-pointer rounded-full border-none px-3.5 py-1.5 text-[12.5px] ${
                  active === item.id
                    ? "bg-plum font-medium text-cream shadow-[0_6px_14px_-8px_rgba(43,10,13,0.8)]"
                    : "bg-transparent text-plum/55 hover:bg-plum/[0.05] hover:text-plum"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            {search && (
              <label className="relative hidden xl:block">
                <span className="sr-only">Search</span>
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum/35">
                  <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4">
                    <circle cx="9" cy="9" r="5.5" />
                    <path d="M13 13l3.5 3.5" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  type="search"
                  value={search.value}
                  onChange={(event) => search.onChange(event.target.value)}
                  placeholder={search.placeholder}
                  className="w-[220px] rounded-full border bg-paper/70 py-2 pl-10 pr-3 text-[12px] text-plum placeholder:text-plum/35 transition-colors focus:border-plum/35 focus:bg-paper focus:outline-none"
                  style={{ borderColor: "var(--space-line)" }}
                />
              </label>
            )}

            <span className="hidden text-right sm:block">
              <span className="block text-[10.5px] leading-tight text-plum/45">{LABEL[kind]}</span>
              <span className="block text-[11.5px] font-medium leading-tight">{accountName}</span>
            </span>

            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full text-[10.5px] font-semibold ring-1 ${
                kind === "student" ? "bg-gold text-plum ring-plum/10" : "bg-plum text-gold ring-plum/20"
              }`}
              aria-hidden="true"
            >
              {initials(accountName) || (kind === "student" ? "AL" : "AC")}
            </span>

            <button
              type="button"
              onClick={onExit}
              className="nav-tab cursor-pointer rounded-full border bg-transparent px-3 py-1.5 text-[11.5px] font-medium text-plum/60 hover:bg-plum/5 hover:text-plum"
              style={{ borderColor: "var(--space-line-strong)" }}
            >
              Exit
            </button>
          </div>
        </div>

        <div className="mx-auto mt-2 flex max-w-[1200px] gap-1.5 overflow-x-auto rounded-full border bg-paper/80 p-1 backdrop-blur-md md:hidden" style={{ borderColor: "var(--space-line)" }}>
          {nav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onTab(item.id)}
              aria-current={active === item.id ? "page" : undefined}
              className={`shrink-0 cursor-pointer rounded-full border-none px-3 py-1.5 text-[11.5px] ${
                active === item.id ? "bg-plum font-medium text-cream" : "bg-transparent text-plum/55"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-3 pb-24 pt-6 sm:px-5 sm:pt-9">{children}</main>
    </div>
  );
}

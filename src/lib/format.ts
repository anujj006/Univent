const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric" });
const month = new Intl.DateTimeFormat("en-GB", { month: "short" });
const time = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit" });
const fullDate = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

export const fmtWeekday = (iso: string) => weekday.format(new Date(iso));
export const fmtDay = (iso: string) => day.format(new Date(iso));
export const fmtMonth = (iso: string) => month.format(new Date(iso));
export const fmtTime = (iso: string) => time.format(new Date(iso));
export const fmtDate = (iso: string) => fullDate.format(new Date(iso));
export const fmtWhen = (iso: string) => `${fmtDate(iso)} · ${fmtTime(iso)}`;

/** Local calendar day as YYYY-MM-DD. */
export function localIsoDay(iso: string) {
  const d = new Date(iso);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dayOfMonth}`;
}

export function isLive(startAt: string, endAt: string) {
  const now = Date.now();
  return new Date(startAt).getTime() <= now && now <= new Date(endAt).getTime();
}

export function isPast(endAt: string) {
  return new Date(endAt).getTime() < Date.now();
}

export function isUpcoming(startAt: string) {
  return new Date(startAt).getTime() > Date.now();
}

/** Check-in is open from 2 hours before start to 2 hours after end, as the API defines. */
export function checkInOpen(startAt: string, endAt: string) {
  const now = Date.now();
  return now >= new Date(startAt).getTime() - 2 * 3600_000 && now <= new Date(endAt).getTime() + 2 * 3600_000;
}

export function shortCodeOf(registrationId: string) {
  return registrationId.replace(/-/g, "").slice(-8).toUpperCase();
}

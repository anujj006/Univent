import type { UserView } from "./api";

const KEY = "univent.session.v1";

export type SpaceName = "student" | "organizer";

export type StoredSession = {
  token: string;
  user: UserView;
  space: SpaceName | null;
};

export function readStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.token || !parsed?.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredSession | null) {
  try {
    if (session) {
      sessionStorage.setItem(KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(KEY);
    }
  } catch {
    // Storage can be blocked. The session then lasts for this page only.
  }
}

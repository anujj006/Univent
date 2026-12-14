import { useEffect, useState } from "react";
import Hero52 from "@/components/originkit/hero-52";
import AuthPage from "@/components/univent/AuthPage";
import type { AuthPayload } from "@/components/univent/AuthPage";
import StudentSpace from "@/components/univent/StudentSpace";
import OrganizerSpace from "@/components/univent/OrganizerSpace";
import { demoLogin, login, register, setAccessToken, setTokenListener } from "@/lib/api";
import type { UserView } from "@/lib/api";
import { readStoredSession, writeStoredSession } from "@/lib/session";
import { stitchBodyHtml } from "./stitch-content";
import { stitchScript } from "./stitch-script";

type Space = "student" | "organizer" | null;

type Session = { token: string; user: UserView };

export default function App() {
  const [stored] = useState(() => {
    const saved = readStoredSession();
    if (saved) setAccessToken(saved.token);
    return saved;
  });
  const [authOpen, setAuthOpen] = useState(false);
  const [space, setSpace] = useState<Space>(stored?.space ?? null);
  const [session, setSession] = useState<Session | null>(stored ? { token: stored.token, user: stored.user } : null);

  useEffect(() => {
    setTokenListener((token) => {
      const saved = readStoredSession();
      if (saved && token) writeStoredSession({ ...saved, token });
    });
    return () => setTokenListener(null);
  }, []);

  useEffect(() => {
    const el = document.createElement("script");
    el.textContent = stitchScript;
    document.body.appendChild(el);
    return () => {
      document.body.removeChild(el);
    };
  }, []);

  // Sign in links and "Run an event" buttons open the auth page.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("a.signin, [data-auth]")) {
        event.preventDefault();
        setAuthOpen(true);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!authOpen && !space) return;
    window.scrollTo(0, 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAuthOpen(false);
        setSpace(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authOpen, space]);

  const handleSignIn = async (payload: AuthPayload) => {
    const result = payload.demo
      ? await demoLogin(payload.demo)
      : payload.mode === "register"
        ? await register(payload.fullName?.trim() || "New student", payload.email, payload.password)
        : await login(payload.email, payload.password);

    setAccessToken(result.accessToken);
    const next = { token: result.accessToken, user: result.user };
    setSession(next);
    setAuthOpen(false);
    setSpace(payload.role);
    writeStoredSession({ ...next, space: payload.role });
  };

  const leaveSpace = () => {
    setSpace(null);
    if (session) writeStoredSession({ ...session, space: null });
  };

  if (space === "student") {
    return <StudentSpace onExit={leaveSpace} userName={session?.user.fullName} />;
  }

  if (space === "organizer") {
    return <OrganizerSpace onExit={leaveSpace} userName={session?.user.fullName} />;
  }

  if (authOpen) {
    return <AuthPage onClose={() => setAuthOpen(false)} onSignIn={handleSignIn} />;
  }

  return (
    <>
      <Hero52 />
      <div dangerouslySetInnerHTML={{ __html: stitchBodyHtml }} />
    </>
  );
}

import { useEffect, useState } from "react";
import Hero52 from "@/components/originkit/hero-52";
import AuthPage from "@/components/univent/AuthPage";
import StudentSpace from "@/components/univent/StudentSpace";
import OrganizerSpace from "@/components/univent/OrganizerSpace";
import { stitchBodyHtml } from "./stitch-content";
import { stitchScript } from "./stitch-script";

type Space = "student" | "organizer" | null;

export default function App() {
  const [authOpen, setAuthOpen] = useState(false);
  const [space, setSpace] = useState<Space>(null);

  useEffect(() => {
    const el = document.createElement("script");
    el.textContent = stitchScript;
    document.body.appendChild(el);
    return () => {
      document.body.removeChild(el);
    };
  }, []);

  // The hero button is an anchor. Open the auth page when it is clicked.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("a.signin")) {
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

  if (space === "student") {
    return <StudentSpace onExit={() => setSpace(null)} />;
  }

  if (space === "organizer") {
    return <OrganizerSpace onExit={() => setSpace(null)} />;
  }

  if (authOpen) {
    return (
      <AuthPage
        onClose={() => setAuthOpen(false)}
        onSignIn={(role) => {
          setAuthOpen(false);
          setSpace(role);
        }}
      />
    );
  }

  return (
    <>
      <Hero52 />
      <div dangerouslySetInnerHTML={{ __html: stitchBodyHtml }} />
    </>
  );
}

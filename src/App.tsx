import { useEffect, useState } from "react";
import Hero52 from "@/components/originkit/hero-52";
import AuthPage from "@/components/univent/AuthPage";
import { stitchBodyHtml } from "./stitch-content";
import { stitchScript } from "./stitch-script";

export default function App() {
  const [authOpen, setAuthOpen] = useState(false);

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
    if (!authOpen) return;
    window.scrollTo(0, 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAuthOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authOpen]);

  if (authOpen) {
    return <AuthPage onClose={() => setAuthOpen(false)} />;
  }

  return (
    <>
      <Hero52 />
      <div dangerouslySetInnerHTML={{ __html: stitchBodyHtml }} />
    </>
  );
}

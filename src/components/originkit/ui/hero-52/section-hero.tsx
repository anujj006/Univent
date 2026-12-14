// Delivered by Originkit · stack: nextjs · styling: tailwind
/* eslint-disable */
// @ts-nocheck
"use client"
import TwistRibbon from "@/components/originkit/ui/hero-52/twist-ribbon";

export function SectionHero() {
  return (
    <div className="hero-52">
    <>
      <div id="ribbon">
        <TwistRibbon
          background="#2A0A12"
          baseColor="#F4E3B0"
          accentColor="#4F8BEA"
          speed={50}
          scale={100}
          hover={200}
          thickness={36}
          colorSplit={100}
          direction={0}
          advanced={{ positionY: 80, boxHeight: 40, cool: 0 }}
          style={{ width: "100%", height: "100%" }}
        />
      </div>
      <header className="nav">
        <div className="brand">
          <svg viewBox="0 0 28 22" fill="none" aria-hidden="true">
            <rect x="1" y="1.3" width="26" height="19.4" rx="4" stroke="currentColor" stroke-width="1.6"></rect>
            <path d="M1.5 7h25" stroke="currentColor" stroke-width="1.6"></path>
            <path d="M9 7v13.3" stroke="currentColor" stroke-width="1.6"></path>
            <path d="M14.2 12.3h7.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.8"></path>
          </svg>{" "}
          univent{" "}
        </div>
        <nav className="links">
          <a href="#events">Events</a>
          <a href="#clubs">Clubs</a>
          <a href="#organizers">Organizers</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="right">
          <a className="signin" href="#">
            Sign in
          </a>
          <a className="cta" href="#events">
            Browse events
          </a>
        </div>
      </header>
      <main className="hero">
        <span className="pill">
          <i />
          New semester · clubs are posting events
        </span>
        <h1>
          Every campus event.
          <br />
          <span>One place to join.</span>
        </h1>
        <p className="sub">
          Find what your clubs run this week, save a seat in one tap, and carry a QR
          ticket on your phone. Organizers check people in at the door in seconds.
        </p>
        <div className="buttons">
          <a className="btn primary" href="#events">
            Browse events{" "}
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </a>
          <a className="btn ghost" href="#" data-auth>
            Run an event
          </a>
        </div>
      </main>
    </>
    </div>
  );
}

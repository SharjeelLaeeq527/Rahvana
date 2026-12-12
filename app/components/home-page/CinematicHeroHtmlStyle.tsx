import React, { useEffect, useRef, useState } from "react";
const heroBg = "/assets/images/heroimage.png";
const eiffelBg = "/assets/images/heroimage.png";
import Link from "next/link";
import { useAuth } from "@/app/context/AuthContext";
import { useLanguage } from "@/app/context/LanguageContext";
import { ir1journeyHref } from "@/lib/constants/routes";

export function CinematicHeroHtmlStyle() {
  // Auth/journey state (must be inside component)
  const { user } = useAuth();
  const { t } = useLanguage();
  const [journeys, setJourneys] = useState<null | any[]>(null);
  const [journeysLoading, setJourneysLoading] = useState(false);

  useEffect(() => {
    let ignore = false;
    if (!user) {
      setJourneys(null);
      return;
    }
    setJourneysLoading(true);
    fetch("/api/journeys")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to fetch journeys");
        const data = await res.json();
        if (!ignore) setJourneys(Array.isArray(data.data) ? data.data : []);
      })
      .catch(() => {
        if (!ignore) setJourneys([]);
      })
      .finally(() => {
        if (!ignore) setJourneysLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [user]);

  const [panel, setPanel] = useState(0);
  const [animating, setAnimating] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number>(0);

  // Animate in text on mount
  useEffect(() => {
    setTimeout(() => document.getElementById("h1")?.classList.add("in"), 100);
    setTimeout(() => document.getElementById("s1")?.classList.add("in"), 250);
    setTimeout(() => document.getElementById("sc")?.classList.add("in"), 400);
  }, []);

  // Scroll, touch, and keyboard navigation
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (animating) return;
      if (e.deltaY > 30 && panel === 0) goTo(1);
      else if (e.deltaY < -30 && panel === 1) goTo(0);
    };
    const handleTouchStart = (e: TouchEvent) => {
      touchStartY.current = e.touches[0].clientY;
    };
    const handleTouchEnd = (e: TouchEvent) => {
      const diff = touchStartY.current - e.changedTouches[0].clientY;
      if (diff > 40 && panel === 0) goTo(1);
      else if (diff < -40 && panel === 1) goTo(0);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "PageDown") goTo(1);
      if (e.key === "ArrowUp" || e.key === "PageUp") goTo(0);
    };
    const stage = stageRef.current;
    stage?.addEventListener("wheel", handleWheel, { passive: true });
    stage?.addEventListener("touchstart", handleTouchStart, { passive: true });
    stage?.addEventListener("touchend", handleTouchEnd, { passive: true });
    document.addEventListener("keydown", handleKey);
    return () => {
      stage?.removeEventListener("wheel", handleWheel);
      stage?.removeEventListener("touchstart", handleTouchStart);
      stage?.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("keydown", handleKey);
    };
    // eslint-disable-next-line
  }, [panel, animating]);

  function goTo(idx: number) {
    if (animating || idx === panel) return;
    setAnimating(true);
    setPanel(idx);
    // Dispatch event so SiteHeader knows which hero panel is active
    window.dispatchEvent(
      new CustomEvent("home-hero-transition", { detail: { transitioned: idx === 1 } })
    );
    setTimeout(() => setAnimating(false), 1100);
  }

  return (
    <div
      className="relative w-full min-h-screen h-screen flex flex-col justify-center items-center bg-cover bg-center"
      style={{ backgroundImage: "url(/assets/images/heroimage.png)" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Inter:wght@300;400;500&display=swap');
        * { box-sizing: border-box; }
        .stage {
          width: 100vw;
          height: 100vh;
          position: relative;
          overflow: hidden;
          cursor: default;
          font-family: 'Inter', sans-serif;
          background: var(--hcb-0d1b2a);
          margin-top: 0 !important;
          padding-top: 0 !important;
        }
        .panel {
          position: absolute;
          inset: 0;
          width: 100vw;
          height: 100vh;
          transition: opacity 0.7s cubic-bezier(0.83,0,0.17,1), transform 0.7s cubic-bezier(0.83,0,0.17,1);
        }
        #p1 { z-index: 2; background-image: url('${eiffelBg}'); background-size: cover; background-position: center; transition: transform 0.7s cubic-bezier(0.83,0,0.17,1), opacity 0.7s cubic-bezier(0.83,0,0.17,1), clip-path 0.7s cubic-bezier(0.83,0,0.17,1); clip-path: ${panel === 1 ? "polygon(0 0, 100% 0, 100% 0%, 0 0%)" : "polygon(0 0, 100% 0, 100% 100%, 0 100%)"}; opacity: ${panel === 1 ? 0 : 1}; pointer-events: ${panel === 1 ? "none" : "auto"}; }
        #p2 { pointer-events: ${panel === 0 ? "none" : "auto"}; }
        .p1-photo { position: absolute; inset: 0; background-image: url('${heroBg}'); background-size: cover; background-position: center; transition: transform 1.4s cubic-bezier(0.25,0.46,0.45,0.94); }
        #p1:hover .p1-photo { transform: scale(1.03); }
        .p1-photo:hover { transform: scale(1.03); }
        .p1-veil { position: absolute; inset: 0; background: linear-gradient(135deg, color-mix(in srgb, var(--hcb-0d1b2a) 78%, transparent) 0%, color-mix(in srgb, var(--hcb-0d1b2a) 45%, transparent) 50%, color-mix(in srgb, var(--hcb-0d1b2a) 15%, transparent) 100%); }
        .p1-content { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 0 6% 5% 7%; margin-top: 90px; }
        .eyebrow-row { display: flex; align-items: center; gap: 12px; margin-bottom: 28px; opacity: 0; transform: translateY(18px); transition: opacity 0.7s ease 0.1s, transform 0.7s ease 0.1s; }
        .eyebrow-row.in { opacity: 1; transform: translateY(0); }
        .e-line { width: 32px; height: 1px; background: var(--hcb-7ecec4); }
        .e-text { font-size: 11px; font-weight: 500; letter-spacing: 0.16em; text-transform: uppercase; color: var(--hcf-7ecec4); }
        .p1-h1 { font-family: 'Cormorant Garamond', serif; font-variant-numeric: lining-nums tabular-nums; font-size: clamp(38px, 6vw, 68px); font-weight: 300; line-height: 1.08; color: #fff; letter-spacing: -0.02em; margin-bottom: 22px; opacity: 0; transform: translateY(22px); transition: opacity 0.8s ease 0.25s, transform 0.8s ease 0.25s; }
        .p1-h1.in { opacity: 1; transform: translateY(0); }
        .p1-h1 em { font-style: italic; color: var(--hcf-6ba59f); }
        .p1-sub { font-size: 15px; font-weight: 300; line-height: 1.72; color: color-mix(in srgb, var(--surface-raised) 68%, transparent); max-width: 420px; margin-bottom: 40px; opacity: 0; transform: translateY(18px); transition: opacity 0.8s ease 0.4s, transform 0.8s ease 0.4s; }
        .p1-sub.in { opacity: 1; transform: translateY(0); }
        .scroll-cta { display: flex; align-items: center; gap: 14px; cursor: pointer; opacity: 0; transform: translateY(14px); transition: opacity 0.8s ease 0.55s, transform 0.8s ease 0.55s; }
        .scroll-cta.in { opacity: 1; transform: translateY(0); }
        .scroll-ring { width: 44px; height: 44px; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--surface-raised) 40%, transparent); display: flex; align-items: center; justify-content: center; transition: border-color 0.3s, transform 0.3s; animation: pulse-ring 2.5s ease-in-out infinite; }
        .scroll-cta:hover .scroll-ring { border-color: var(--hcf-7ecec4); transform: scale(1.1); }
        @keyframes pulse-ring { 0%,100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--hcl-7ecec4) 40%, transparent); } 50% { box-shadow: 0 0 0 8px color-mix(in srgb, var(--hcl-7ecec4) 0%, transparent); } }
        .scroll-label { font-size: 12px; font-weight: 500; letter-spacing: 0.1em; text-transform: uppercase; color: color-mix(in srgb, var(--surface-raised) 55%, transparent); transition: color 0.3s; }
        .scroll-cta:hover .scroll-label { color: var(--hcf-7ecec4); }
        .chevron-down { width: 16px; height: 16px; animation: bounce 1.8s ease-in-out infinite; }
        @keyframes bounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(4px); } }
        #p2 {
          z-index: 1;
          background: var(--hcb-f2ede8);
          display: grid;
          grid-template-columns: 1.2fr 1.8fr;
          position: absolute;
          inset: 0;
          width: 100vw;
          height: 100vh;
        }
        .p2-left {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 0 7% 0 11%;
          z-index: 2;
          height: 100vh;
        }
        .p2-right {
          position: relative;
          overflow: hidden;
          height: 100vh;
        }
        .p2-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          background-color: var(--hcf-0d1b2a);
          background-image: url('${heroBg}');
          background-size: cover;
          background-position: right center;
          clip-path: path('M 0 0 Q 8% 50% 0 100% L 100% 100% L 100% 0 Z');
          transition: transform 0.8s ease;
          box-shadow: -24px 0 48px -16px color-mix(in srgb, var(--hcf-0d1b2a) 10%, transparent);
        }
        .p2-img:hover { transform: scale(1.03); }
        .p2-veil {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          background: linear-gradient(135deg, color-mix(in srgb, var(--hcb-0d1b2a) 78%, transparent) 0%, color-mix(in srgb, var(--hcb-0d1b2a) 45%, transparent) 50%, color-mix(in srgb, var(--hcb-0d1b2a) 15%, transparent) 100%);
          z-index: 2;
          pointer-events: none;
        }
        .p2-img-fade {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, var(--hcb-f2ede8) 0%, color-mix(in srgb, var(--hcb-f2ede8) 92%, transparent) 10%, color-mix(in srgb, var(--hcb-f2ede8) 70%, transparent) 22%, color-mix(in srgb, var(--hcb-f2ede8) 30%, transparent) 38%, transparent 65%);
          z-index: 3;
          pointer-events: none;
        }
        .p2-accent { width: 40px; height: 2px; background: var(--hcb-6b5b7b); margin-bottom: 20px; }
        .p2-eyebrow { font-size: 11px; font-weight: 500; letter-spacing: 0.16em; text-transform: uppercase; color: var(--hcf-6b5b7b); margin-bottom: 18px; }
        .p2-h2 { font-family: 'Cormorant Garamond', serif; font-size: clamp(32px, 4.5vw, 56px); font-weight: 300; line-height: 1.1; color: var(--hcf-1a2530); letter-spacing: -0.02em; margin-bottom: 20px; }
        .p2-h2 em { font-style: italic; color: var(--hcf-6b5b7b); }
        .p2-sub { font-size: 14.5px; font-weight: 300; line-height: 1.74; color: var(--hcf-4a5568); max-width: 380px; margin-bottom: 36px; }
        .btn-row { display: flex; flex-wrap: wrap; gap: 12px; }
        .btn-dark { display: inline-flex; align-items: center; gap: 9px; padding: 13px 22px; background: var(--hcb-2a4549); color: #fff; font-family: 'Inter', sans-serif; font-size: 12.5px; font-weight: 500; letter-spacing: 0.05em; border: none; border-radius: 3px; cursor: pointer; transition: background 0.25s, transform 0.15s; white-space: nowrap; }
        .btn-dark:hover { background: var(--hcb-2a3d52); }
        .btn-dark:active { transform: scale(0.98); }
        .btn-ghost { display: inline-flex; align-items: center; gap: 9px; padding: 12px 20px; background: transparent; color: var(--hcf-1a2530); font-family: 'Inter', sans-serif; font-size: 12.5px; font-weight: 500; letter-spacing: 0.05em; border: 1px solid color-mix(in srgb, var(--hcl-1a2530) 30%, transparent); border-radius: 3px; cursor: pointer; transition: border-color 0.25s, background 0.25s, transform 0.15s; white-space: nowrap; }
        .btn-ghost:hover { border-color: color-mix(in srgb, var(--hcf-1a2530) 70%, transparent); background: color-mix(in srgb, var(--hcb-1a2530) 5%, transparent); }
        .btn-ghost:active { transform: scale(0.98); }
        .btn-arrow { width:14px; height:14px; flex-shrink:0; }
        .back-hint { position: absolute; bottom: 28px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; cursor: pointer; z-index: 10; opacity: ${panel === 1 ? 1 : 0}; transition: opacity 0.5s ease 0.8s; }
        .back-hint span { font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: color-mix(in srgb, var(--hcf-1a2530) 40%, transparent); font-weight: 500; }
        .back-hint:hover span { color: var(--hcf-6b5b7b); }
        /* Nav-dots (navbar) in p1 is now transparent */
        .nav-dots { position: absolute; right: 28px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 10px; z-index: 20; background: transparent !important; padding: 0; }
        .dot { width: 6px; height: 6px; border-radius: 50%; background: color-mix(in srgb, var(--surface-raised) 35%, transparent); cursor: pointer; transition: background 0.3s, transform 0.3s; }
        .dot.active { background: var(--hcb-7ecec4); transform: scale(1.4); }
        .dot.dark { background: color-mix(in srgb, var(--hcb-1a2530) 25%, transparent); }
        .dot.dark.active { background: var(--hcb-6b5b7b); }
      `}</style>
      <div className="stage" ref={stageRef}>
        {/* Nav dots for panel navigation */}
        <div className="nav-dots">
          <div
            className={`dot${panel === 0 ? " active" : ""}${panel === 1 ? " dark" : ""}`}
            onClick={() => goTo(0)}
          />
          <div className={`dot${panel === 1 ? " active dark" : ""}`} onClick={() => goTo(1)} />
        </div>
        {/* PANEL 1 */}
        <div className="panel" id="p1">
          <div className="p1-photo" />
          <div className="p1-veil" />
          <div className="p1-content">
            {/* Eyebrow removed as requested */}
            <h1 className="p1-h1" id="h1">
              Your IR-1
              <br />
              Journey, <em>Simplified</em>
            </h1>
            <p className="p1-sub" id="s1">
              Bringing clarity to each stage, making the process feel more structured and easier to
              move through from start to finish.
            </p>
            <div className="scroll-cta" id="sc" onClick={() => goTo(1)}>
              <div className="scroll-ring">
                <svg className="chevron-down" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M4 6l4 4 4-4"
                    stroke="white"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="scroll-label">Discover your path</span>
            </div>
          </div>
        </div>
        {/* PANEL 2  */}
        <div className="panel" id="p2" style={{ zIndex: 1 }}>
          <div className="p2-left">
            <div className="p2-accent" />
            <p className="p2-eyebrow">Your next chapter</p>
            <h2 className="p2-h2">
              Where could your
              <br />
              life go <em>next?</em>
            </h2>
            <p className="p2-sub">
              Rahvana turns the visa process into a clear, confident journey, with tools and
              support designed around you.
            </p>
            <div className="btn-row">
              {/* Robust CTA logic, now using Next.js Link and translation for resume journey */}
              {(!user || journeysLoading) && (
                <Link href={ir1journeyHref} className="btn-dark">
                  Start your journey
                  <svg className="btn-arrow" viewBox="0 0 14 14" fill="none">
                    <path
                      d="M1 7h12M8 3l5 4-5 4"
                      stroke="white"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
              )}
              {user && journeys && journeys.length > 0 && (
                <Link href="/user-dashboard" className="btn-ghost">
                  {t("homePage.resumeJourney") || "Resume my journey"}
                  <svg className="btn-arrow" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="5.5" stroke="#1a2530" strokeWidth="1.2" />
                    <path d="M5.5 5v4l4-2z" fill="#1a2530" />
                  </svg>
                </Link>
              )}
              {user && journeys && journeys.length === 0 && !journeysLoading && (
                <Link href={ir1journeyHref} className="btn-dark">
                  Start my journey
                  <svg className="btn-arrow" viewBox="0 0 14 14" fill="none">
                    <path
                      d="M1 7h12M8 3l5 4-5 4"
                      stroke="white"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
              )}
            </div>
          </div>
          <div className="p2-right">
            <div className="p2-img" />
            <div className="p2-veil" />
            <div className="p2-img-fade" />
          </div>
        </div>
      </div>
    </div>
  );
}

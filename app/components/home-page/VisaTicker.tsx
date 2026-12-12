"use client";

import React, { useMemo } from "react";
import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";
import {
  generateNarrative,
  type CaseFields,
  type NarrativeJourneyContext,
} from "@/lib/narrative/narrativeEngine";

type DotColor = "blue" | "green" | "amber" | "red" | "purple" | "gray";

interface TickerItem {
  dot: DotColor;
  tag: string;
  text: string;
}

const DOT_COLORS: Record<DotColor, string> = {
  blue: "var(--hcf-97c9e3)",
  green: "var(--hcf-85d4c3)",
  amber: "var(--hcf-e0c28d)",
  red: "var(--hcf-e69a9a)",
  purple: "var(--hcf-b1b1e6)",
  gray: "color-mix(in srgb, var(--surface-raised) 20%, transparent)",
};

// ─── Item builder ─────────────────────────────────────────────────────────────

function buildItems(user: CaseFields, journeyContext?: NarrativeJourneyContext): TickerItem[] {
  const narrative = generateNarrative(user, journeyContext ?? {});
  const items: TickerItem[] = [];

  // Policy alert — always FIRST when present; red dot, hard to miss
  if (narrative.policyAlert) {
    items.push({ dot: "red", tag: "Alert", text: narrative.policyAlert });
  }

  // Stage badge
  if (narrative.badge) {
    items.push({ dot: "green", tag: "Status", text: narrative.badge });
  }

  // Headline
  if (narrative.headline) {
    items.push({ dot: "blue", tag: "Case", text: narrative.headline });
  }

  // Context
  if (narrative.why) {
    items.push({ dot: "gray", tag: "What this means?", text: narrative.why });
  }

  // Estimate — from narrative engine only (single source of truth)
  if (narrative.estimate) {
    items.push({ dot: "purple", tag: "Estimate", text: narrative.estimate });
  }

  // Action
  if (narrative.action) {
    items.push({ dot: "amber", tag: "Action", text: narrative.action });
  }

  return items;
}

function getLiveLabel(pathname: string | null) {
  const normalized = (pathname || "").toLowerCase();
  const lastSegment = normalized.split("/").filter(Boolean).pop() || "";

  if (normalized.includes("ir-5") || lastSegment.includes("ir-5")) {
    return "IR-5 Live";
  }

  if (
    normalized.includes("ir-1") ||
    lastSegment.includes("ir-1") 
  ) {
    return "IR-1 Live";
  }

  if (lastSegment) {
    const pretty = lastSegment
      .replace(/-journey$/, "")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());

    return `${pretty} Live`;
  }

  return "Visa Live";
}

// ─── Component ────────────────────────────────────────────────────────────────

export interface VisaTickerProps {
  user: CaseFields;
  journeyContext?: NarrativeJourneyContext;
  speed?: number;
  className?: string;
  style?: CSSProperties;
}

export default function VisaTicker({
  user,
  journeyContext,
  speed = 50,
  className,
  style,
}: VisaTickerProps) {
  const pathname = usePathname();
  const items = useMemo(() => buildItems(user, journeyContext), [user, journeyContext]);
  const liveLabel = useMemo(() => getLiveLabel(pathname), [pathname]);

  const duration = Math.max(20, Math.min(90, speed + items.length * 2.5));

  if (items.length === 0) return null;

  return (
    <>
      <style>{`
        @keyframes ir1-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes ir1-blink {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.25; }
        }
        @keyframes ir1-blink-red {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
        .ir1-ticker-inner {
          animation: ir1-scroll ${duration}s linear infinite;
        }
        .ir1-ticker-inner:hover {
          animation-play-state: paused;
        }
      `}</style>

      <div
        className={className}
        style={{
          background: "linear-gradient(90deg, var(--hcb-1e3840) 0%, var(--hcb-2c4a52) 40%, var(--hcb-2c4a52) 100%)",
          border: "1px solid var(--hcl-3e6472)",
          borderRadius: 10,
          minHeight: 44,
          display: "flex",
          alignItems: "stretch",
          overflow: "hidden",
          boxShadow: "0 2px 12px rgba(28, 52, 60, 0.35), inset 0 1px 0 rgba(104, 170, 191, 0.08)",
          ...style,
        }}
      >
        {/* ── Left label ── */}
        <div
          style={{
            padding: "0 16px",
            display: "flex",
            alignItems: "center",
            gap: 9,
            flexShrink: 0,
            background: "var(--hcb-1a323c)",
            borderRight: "1px solid var(--hcl-3e6472)",
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: "var(--surface-raised)",
              flexShrink: 0,
              animation: "ir1-blink 2.5s ease-in-out infinite",
            }}
          />
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: "0.12em",
              color: "#ffffff",
              textTransform: "uppercase",
              WebkitFontSmoothing: "antialiased",
            }}
          >
            {liveLabel}
          </span>
        </div>

        {/* ── Scrolling strip ── */}
        <div
          style={{
            flex: 1,
            overflow: "hidden",
            position: "relative",
            display: "flex",
            alignItems: "center",
          }}
        >
          <div
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              bottom: 0,
              width: 64,
              background: "linear-gradient(to left, var(--hcb-2c4a52), transparent)",
              pointerEvents: "none",
              zIndex: 1,
            }}
          />

          <div
            className="ir1-ticker-inner"
            style={{
              display: "flex",
              alignItems: "center",
              width: "max-content",
              whiteSpace: "nowrap",
              willChange: "transform",
            }}
          >
            {[0, 1].map((groupIndex) => (
              <div
                key={groupIndex}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexShrink: 0,
                  paddingLeft: groupIndex === 0 ? 20 : 0,
                }}
              >
                {items.map((item, index) => (
                  <React.Fragment key={`${groupIndex}-${item.tag}-${index}`}>
                    <TickerItemEl item={item} />
                    {index < items.length - 1 && (
                      <span
                        style={{
                          display: "inline-block",
                          width: 1,
                          height: 13,
                          background: "var(--hcb-3e6472)",
                          flexShrink: 0,
                          margin: "0 24px",
                        }}
                      />
                    )}
                    {index === items.length - 1 && (
                      <span style={{ display: "inline-block", width: 52 }} />
                    )}
                  </React.Fragment>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Single item ──────────────────────────────────────────────────────────────

function TickerItemEl({ item }: { item: TickerItem }) {
  const isAction = item.tag === "Action";
  const isEstimate = item.tag === "Estimate";
  const isStatus = item.tag === "Status";
  const isAlert = item.tag === "Alert";

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        flexShrink: 0,
      }}
    >
      {/* Dot — alert dots blink faster */}
      <span
        style={{
          width: 5,
          height: 5,
          borderRadius: "50%",
          flexShrink: 0,
          background: DOT_COLORS[item.dot],
          animation: isAlert ? "ir1-blink-red 1s ease-in-out infinite" : undefined,
        }}
      />

      {/* Tag */}
      <span
        style={{
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: "0.09em",
          color: isAlert ? "var(--hcf-e69a9a)" : "var(--hcf-a1c6d4)",
          textTransform: "uppercase",
          marginRight: 1,
          WebkitFontSmoothing: "antialiased",
        }}
      >
        {item.tag}
      </span>

      {/* Text */}
      <span
        style={{
          fontSize: 12.5,
          fontWeight: isEstimate || isStatus || isAlert ? 600 : 500,
          letterSpacing: "0.01em",
          color: isAction ? "#F0DEB8" : isStatus ? "var(--hcf-85d4c3)" : isAlert ? "#FFBCBC" : "#ffffff",
          lineHeight: 1.4,
          WebkitFontSmoothing: "antialiased",
        }}
      >
        {item.text}
      </span>
    </span>
  );
}

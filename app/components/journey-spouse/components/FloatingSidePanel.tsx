"use client";

/**
 * FloatingSidePanel — reusable wrapper for any fixed right-side panel.
 *
 * Positioning accounts for the IR-1 journey page layout:
 *   - Top navbar:       ~70px
 *   - Step breadcrumb:  52px  (sticky at top-[70px])
 *   - Bottom step nav:  58px
 *
 * So panel starts at 136px from top and ends 74px from bottom —
 * no overlap with header, breadcrumb, or progress/nav bar.
 *
 * Unbounded panels fade out when the footer enters view. A supplied section
 * boundary keeps a panel fixed until it reaches that section's bottom.
 * Only renders at xl+ screens (≥1280px).
 */

import React, { useEffect, useState } from "react";
import { useHideOnFooter } from "@/lib/hooks/useHideOnFooter";

interface FloatingSidePanelProps {
  children: React.ReactNode;
  /** Constrains the panel to this section instead of hiding it for the footer. */
  boundaryRef?: React.RefObject<HTMLElement | null>;
  /**
   * Top offset in px.
   * Default 136 = 70px navbar + 52px breadcrumb + 14px gap.
   */
  top?: number;
  /** Right offset in px (default 20) */
  right?: number;
  /** Panel width in px (default 272) */
  width?: number;
  /** z-index — below sticky header (z-40) so header covers on scroll (default 10) */
  zIndex?: number;
  /** Extra class names */
  className?: string;
}

export function FloatingSidePanel({
  children,
  boundaryRef,
  top = 136,
  right = 20,
  width = 272,
  zIndex = 10,
  className,
}: FloatingSidePanelProps) {
  const hideForFooter = useHideOnFooter(80, !boundaryRef);
  const [boundaryPosition, setBoundaryPosition] = useState<{ top: number; height: number } | null>(
    null
  );

  useEffect(() => {
    if (!boundaryRef) return;

    let animationFrame: number | null = null;
    const updatePosition = () => {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        animationFrame = null;
        const section = boundaryRef.current;
        if (!section) {
          setBoundaryPosition(null);
          return;
        }

        const rect = section.getBoundingClientRect();
        const desiredHeight = Math.max(0, window.innerHeight - top - 74);
        const sectionBottom = rect.bottom - 48;
        const panelTop = Math.max(rect.top, Math.min(top, sectionBottom - desiredHeight));
        const height = Math.max(0, Math.min(desiredHeight, sectionBottom - panelTop));

        setBoundaryPosition((previous) =>
          previous?.top === panelTop && previous.height === height
            ? previous
            : { top: panelTop, height }
        );
      });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    const resizeObserver = new ResizeObserver(updatePosition);
    if (boundaryRef.current) resizeObserver.observe(boundaryRef.current);

    return () => {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
      resizeObserver.disconnect();
    };
  }, [boundaryRef, top]);

  return (
    <aside
      className={`hidden xl:block ${className ?? ""}`}
      style={{
        position: "fixed",
        top: boundaryPosition?.top ?? top,
        right,
        width,
        height: boundaryPosition?.height ?? `calc(100vh - ${top}px - 74px)`,
        zIndex,
        opacity: hideForFooter ? 0 : 1,
        pointerEvents: hideForFooter ? "none" : "auto",
        transition: boundaryRef ? "none" : "opacity 0.25s ease",
      }}
    >
      <div
        className="panel-scrollbar"
        style={{
          height: "100%",
          overflowY: "auto",
          paddingRight: 6,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{children}</div>
      </div>
    </aside>
  );
}

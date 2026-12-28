"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { DARK_MODE_ENABLED } from "@/lib/feature-flags";
import { cn } from "@/lib/utils";
import { useIsForcedLight } from "./AppThemeProvider";

const THEME_OPTIONS = [
  { value: "light", label: "Light", Icon: Sun, desc: "Crisp daylight" },
  { value: "dark", label: "Dark", Icon: Moon, desc: "Easy on the eyes" },
  { value: "system", label: "System", Icon: Monitor, desc: "Matches device" },
] as const;

/**
 * Creative half-moon / half-sun contrast circle with the Rahvana bird SVG bridging the light & dark boundary. Opens a Light / Dark / System popover.
 */
export function HeaderThemeToggle({ className }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const forcedLight = useIsForcedLight();
  const [mounted, setMounted] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  if (!DARK_MODE_ENABLED) return null;

  const current = mounted ? theme : "system";
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <div ref={containerRef} className={cn("relative inline-flex items-center", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Appearance theme"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Switch appearance (Light / Dark / System)"
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full border transition-colors",
          "border-line bg-surface-raised/80 text-strong hover:bg-surface-sunken",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          open && "border-primary/50 bg-surface-sunken"
        )}
      >
        {/* Minimalistic half-filled contrast circle */}
        <svg
          viewBox="0 0 24 24"
          className="h-4.5 w-4.5"
          aria-hidden="true"
        >
          <defs>
            <clipPath id="rahvana-half-left">
              <rect x="0" y="0" width="12" height="24" />
            </clipPath>
          </defs>
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="currentColor"
            clipPath="url(#rahvana-half-left)"
            className={cn(
              "origin-center transition-transform duration-300",
              isDark ? "rotate-180" : "rotate-0"
            )}
          />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Theme options"
          className={cn(
            "absolute right-0 top-full z-50 mt-2 w-52 origin-top-right rounded-2xl border p-1.5 shadow-xl backdrop-blur-md",
            "border-line bg-surface-raised/95 text-strong animate-in fade-in-0 zoom-in-95 duration-150"
          )}
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider uppercase text-subtle">
            Appearance
          </div>
          <div className="space-y-0.5">
            {THEME_OPTIONS.map(({ value, label, Icon, desc }) => {
              const selected = current === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    setTheme(value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                    selected
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-strong hover:bg-surface-sunken"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      <span className="block leading-tight">{label}</span>
                      <span className="block text-[10px] font-normal text-subtle">{desc}</span>
                    </span>
                  </span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
          {mounted && forcedLight && theme !== "light" && (
            <p className="mt-1.5 border-t border-line px-2.5 pt-1.5 text-[10px] text-subtle">
              This page stays light for readability.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

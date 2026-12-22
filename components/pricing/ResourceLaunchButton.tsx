"use client";

import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { usePlan } from "@/app/context/PlanContext";

export default function ResourceLaunchButton({
  href,
  size = "detail",
  className = "",
  kind = "tools",
  label: labelOverride,
}: {
  href: string;
  className?: string;
  size?: "detail" | "card";
  kind?: "tools" | "guides" | "services";
  /** Force the button text (e.g. the resource detail page always says "Explore …"). */
  label?: string;
}) {
  const router = useRouter();
  const plan = usePlan();
  const noun = kind === "guides" ? "Guide" : kind === "services" ? "Service" : "Tool";
  // ORIGINAL tier-dependent label kept as default when no override is passed:
  // const label = `${plan.tier === "free" ? "Explore" : "Launch"} ${noun}`;
  const label = labelOverride ?? `${plan.tier === "free" ? "Explore" : "Launch"} ${noun}`;

  const sizeClasses = size === "card" ? "px-3.5 py-1.5 text-[12px]" : "px-7 py-3.5 text-[15px]";

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        router.push(href);
      }}
      className={`text-brand-text border-rahvana-primary bg-surface-raised inline-flex items-center justify-center rounded-full border font-semibold transition-all duration-200 hover:bg-rahvana-primary hover:text-white hover:shadow-lg hover:shadow-rahvana-primary/20 focus:ring-rahvana-primary/20 focus:ring-2 focus:outline-none active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${sizeClasses} ${className}`}
    >
      {label}
      <ArrowRight className={`${size === "card" ? "ml-1.5 h-3.5 w-3.5" : "ml-2 h-4 w-4"}`} />
    </button>
  );
}

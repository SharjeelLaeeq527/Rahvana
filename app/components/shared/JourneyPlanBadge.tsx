import Image from "next/image";

type JourneyPlanBadgeProps = {
  tier?: string | null;
  className?: string;
  showLabel?: boolean;
  iconOnly?: boolean;
};

const TIER_STYLES: Record<string, string> = {
  executive:
    "border-amber-200/80 bg-linear-to-r from-amber-50/95 to-yellow-100/80 text-amber-900 shadow-amber-950/10 dark:border-amber-400/50 dark:from-amber-950/85 dark:to-amber-900/75 dark:text-amber-200 dark:shadow-black/30",
  premium:
    "border-violet-200/80 bg-linear-to-r from-violet-50/95 to-indigo-100/80 text-violet-900 shadow-violet-950/10 dark:border-violet-400/45 dark:from-slate-900/90 dark:to-indigo-950/85 dark:text-violet-200 dark:shadow-black/30",
  basic:
    "border-teal-200/80 bg-linear-to-r from-teal-50/95 to-emerald-100/80 text-teal-900 shadow-teal-950/10 dark:border-teal-400/45 dark:from-teal-950/85 dark:to-emerald-950/80 dark:text-teal-200 dark:shadow-black/30",
  free: "border-line/90 bg-white/90 text-slate-700 shadow-slate-950/5 dark:border-white/30 dark:bg-slate-700 dark:text-white dark:shadow-black/30",
};

const TIER_ICON_CLASSES: Record<string, string> = {
  executive: "dark:brightness-110",
  premium: "dark:brightness-125 dark:contrast-110",
  basic: "dark:brightness-150 dark:saturate-125",
  free: "dark:brightness-0 dark:invert dark:opacity-100 dark:drop-shadow-[0_0_2px_rgba(255,255,255,0.45)]",
};

const TIER_IMAGES: Record<string, string> = {
  executive: "/icons/Executive.png",
  premium: "/icons/Premium.png",
  basic: "/icons/Basic.png",
  free: "/icons/Free.png",
};

/** Compact, consistent icon-only plan marker for a specific journey. */
export function JourneyPlanBadge({
  tier,
  className = "",
  showLabel = false,
  iconOnly = true,
}: JourneyPlanBadgeProps) {
  const normalizedTier = tier?.toLowerCase() || "free";
  const label =
    normalizedTier === "free"
      ? "Free"
      : normalizedTier.charAt(0).toUpperCase() + normalizedTier.slice(1);
  const style = TIER_STYLES[normalizedTier] ?? TIER_STYLES.free;
  const iconClass = TIER_ICON_CLASSES[normalizedTier] ?? TIER_ICON_CLASSES.free;
  const image = TIER_IMAGES[normalizedTier] ?? TIER_IMAGES.free;

  if (iconOnly || !showLabel) {
    return (
      <span
        className={`inline-flex h-7 w-7 items-center justify-center rounded-full border shadow-sm backdrop-blur-xl ${style} ${className}`}
        title={`${label} Plan`}
        aria-label={`${label} journey plan`}
      >
        <Image
          src={image}
          alt={`${label} plan`}
          width={18}
          height={18}
          className={`h-[18px] w-[18px] object-contain ${iconClass}`}
          aria-hidden="true"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-bold tracking-[0.12em] uppercase shadow-sm backdrop-blur-xl ${style} ${className}`}
      title={`${label} Plan`}
      aria-label={`${label} journey plan`}
    >
      <Image
        src={image}
        alt=""
        width={18}
        height={18}
        className={`h-[18px] w-[18px] object-contain ${iconClass}`}
        aria-hidden="true"
      />

      <span className="hidden md:block">{label}</span>
    </span>
  );
}
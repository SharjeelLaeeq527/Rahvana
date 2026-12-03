import RahvanaCoin from "@/components/wallet/RahvanaCoin";

/**
 * Credit-cost icon for standalone resources: the Rahvana gold credit coin
 * (`components/wallet/RahvanaCoin.tsx`), the same coin the header wallet shows.
 *
 * `kind` is kept so a section can get its own variant later; today all three
 * share the coin.
 */
export type CreditIconKind = "tools" | "guides" | "services";

/** What users call the wallet currency. Change it here to rename the price labels. */
export const CURRENCY_LABEL = "credits";

/*
 * Price text matches the header wallet balance and the card footer actions:
 * a bold, tabular teal number with a lighter label in the same teal.
 */
const NUMBER_CLS =
  "text-[15px] font-bold leading-none tabular-nums text-[#0d7377] dark:text-[#32e0c4]";
const LABEL_CLS = "font-medium leading-none text-[#0d7377]/80 dark:text-[#32e0c4]/80";

export interface CreditTypeIconProps {
  kind: CreditIconKind;
  size?: number;
  className?: string;
  /** When provided, displays the amount cleanly beside the coin */
  amount?: number | string | null;
  /** Label after the amount (defaults to CURRENCY_LABEL when amount is present) */
  suffix?: string | false;
  /** Optional layout style: "inline" (default) or "stacked" */
  layout?: "inline" | "stacked";
  /** Optional extra classes for the container */
  amountClassName?: string;
}

export default function CreditTypeIcon({
  size = 28,
  className = "",
  amount,
  suffix = CURRENCY_LABEL,
  layout = "inline",
  amountClassName = "",
}: CreditTypeIconProps) {
  const icon = <RahvanaCoin size={size} className={className} />;

  // Standalone icon mode
  if (amount === undefined || amount === null) {
    return icon;
  }

  if (layout === "stacked") {
    return (
      <div className={`inline-flex items-center gap-1.5 select-none ${amountClassName}`}>
        {icon}
        <div className="flex flex-col justify-center leading-tight">
          <span className={NUMBER_CLS}>{amount}</span>
          {suffix && <span className={`mt-0.5 text-[12px] ${LABEL_CLS}`}>{suffix}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${amountClassName}`}>
      {icon}
      <div className="flex items-baseline gap-1 leading-none">
        <span className={NUMBER_CLS}>{amount}</span>
        {suffix && <span className={`text-[13px] ${LABEL_CLS}`}>{suffix}</span>}
      </div>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { useJourneyEnvironment } from "@/lib/hooks/useJourneyEnvironment";
import { getJourneyUpgradeHref } from "@/lib/pricing/journeyUpgradeHref";
import type { PlanTier } from "@/lib/entitlements/config";

/**
 * Upgrade prompt for a journey dashboard. Offers the tiers above THIS journey's
 * tier (not the account's), and its Upgrade button opens /pricing for this
 * journey's category, where the journey-aware checkout lives.
 */
export function JourneyUpgradeModal({
  feature,
  journeyTier,
  onClose,
}: {
  feature: string;
  journeyTier: PlanTier;
  onClose: () => void;
}) {
  const router = useRouter();
  const { journeyCategory } = useJourneyEnvironment();
  return (
    <UpgradeModal
      feature={feature}
      currentTier={journeyTier}
      onClose={onClose}
      onConfirm={(_action, target) => router.push(getJourneyUpgradeHref(journeyCategory, target))}
    />
  );
}

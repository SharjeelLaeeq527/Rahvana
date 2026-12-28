"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Plus,
  Route,
  Users,
  Camera,
  Pencil,
  Check,
  X,
  Loader2,
  MoreVertical,
  Search,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useCandidate } from "@/app/context/CandidateContext";
import { useUserProfile } from "@/app/context/UserProfileContext";
import { PlanContext } from "@/app/context/PlanContext";
import { useToast } from "@/app/components/shared/ToastProvider";
import { JourneyProgressRecord, listUserJourneys } from "@/lib/journey/journeyProgressService";
import { createClient } from "@/lib/supabase/client";
import { getBaseVisaCategory } from "@/lib/candidate/candidateSyncService";
import { findCandidateForJourneyKey, isSamePool } from "@/lib/candidate/candidateKeys";
import {
  f4journeyHref,
  getJourneyHrefByType,
  ir1journeyHref,
  ir5journeyHref,
} from "@/lib/constants/routes";
import { F4_ENABLED, IR5_ENABLED } from "@/lib/feature-flags";
import { Loader } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { JourneyPlanBadge } from "@/app/components/shared/JourneyPlanBadge";
import { uploadJourneyImage } from "@/lib/journey/imageUploadHelper";
import { FilterPanel, FilterField } from "@/app/components/shared/FilterPanel";

const JOURNEY_ALIASES: Record<string, string> = {
  "ir-1": "ir1",
  "ir1-spouse": "ir1",
  "ir1-spouse-visa": "ir1",
  "ir-1-spouse": "ir1",
  "ir-1-spouse-visa": "ir1",
  "ir-5": "ir5",
  "ir-2": "ir2",
  ir2: "ir2",
  "ir2-child": "ir2",
  "ir2-child-visa": "ir2",
  "ir-2-child": "ir2",
  "ir-2-child-visa": "ir2",
  "f-4": "f4",
  f4: "f4",
  "f4-sibling": "f4",
  "f-4-sibling": "f4",
};

const normalizeJourneyId = (id: string): string => {
  const base = id
    .toLowerCase()
    .replace(/-journey$/, "")
    .trim();
  return JOURNEY_ALIASES[base] ?? base;
};

interface JourneyMeta {
  name: string;
  description: string;
  route: string;
  image: string;
  code: string;
}

const JOURNEY_META: Record<string, JourneyMeta> = {
  ir1: {
    name: "IR-1 Spouse Visa",
    description: "A guided immigration journey for the spouse of a U.S. citizen.",
    route: ir1journeyHref,
    image: "/assets/images/ir1-doc-vault-image.jpg",
    code: "IR-1",
  },
  ir5: {
    name: "IR-5 Parents Visa",
    description: "A guided immigration journey for parents of U.S. citizens.",
    route: ir5journeyHref,
    image: "/assets/images/ir5-doc-vault-image.png",
    code: "IR-5",
  },
  ir2: {
    name: "IR-2 Child Visa",
    description: "A guided immigration journey for unmarried children under 21 of U.S. citizens.",
    route: "/visa-category/ir2-journey",
    image: "/assets/images/ir2-doc-vault-image.jpg",
    code: "IR-2",
  },
  f4: {
    name: "F-4 Sibling Visa",
    description: "A guided immigration journey for brothers and sisters of U.S. citizens.",
    route: f4journeyHref,
    image: "/assets/images/f4-sbilings.png",
    code: "F-4",
  },
};

const resolveJourneyMeta = (rawId: string): JourneyMeta & { canonicalId: string } => {
  const canonical = normalizeJourneyId(rawId);
  const baseVisa = getBaseVisaCategory(rawId);
  const baseCanonical =
    baseVisa === "IR-5"
      ? "ir5"
      : baseVisa === "IR-1"
        ? "ir1"
        : baseVisa === "IR-2" || baseVisa === "CR-2"
          ? "ir2"
          : baseVisa === "F-4"
            ? "f4"
            : canonical;

  const meta = JOURNEY_META[baseCanonical] || JOURNEY_META[canonical];

  if (meta) {
    return {
      ...meta,
      canonicalId: baseCanonical,
    };
  }

  const prettyName = canonical
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  return {
    name: prettyName,
    description: "A personalized workspace to guide you through your immigration process.",
    route: getJourneyHrefByType(canonical),
    image: "/assets/images/hero-journey.jpg",
    code: canonical.toUpperCase(),
    canonicalId: canonical,
  };
};

const clampProgress = (value: number) => Math.max(0, Math.min(100, value));

const getProgressPercent = (journey: JourneyProgressRecord) => {
  const completed = journey.completed_steps_count ?? journey.completed_steps?.length ?? 0;

  const total =
    journey.total_steps_count && journey.total_steps_count > 0
      ? journey.total_steps_count
      : Math.max(completed * 2, 1);

  return clampProgress(Math.round((completed / total) * 100));
};

const getCompletedSteps = (journey: JourneyProgressRecord) =>
  journey.completed_steps_count ?? journey.completed_steps?.length ?? 0;

const getTotalSteps = (journey: JourneyProgressRecord) => {
  const completed = getCompletedSteps(journey);

  return journey.total_steps_count && journey.total_steps_count > 0
    ? journey.total_steps_count
    : Math.max(completed * 2, 1);
};

const getActivityLabel = (journey: JourneyProgressRecord) => {
  const rawTimestamp = journey.last_updated_at || journey.updated_at || journey.started_at;

  if (!rawTimestamp) {
    return "Recently";
  }

  const date = new Date(rawTimestamp);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const diffMinutes = Math.max(1, Math.round(diffMs / 60_000));

  if (diffMinutes < 60) {
    return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;
  }

  const diffHours = Math.round(diffMinutes / 60);

  if (diffHours < 24) {
    return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
  }

  const diffDays = Math.round(diffHours / 24);

  if (diffDays < 30) {
    return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getJourneyStatus = (
  journey?: JourneyProgressRecord | null,
  progress: number = 0,
  tier?: string
) => {
  if (progress >= 100) {
    return {
      label: "Completed",
      className: "border-emerald-300/40 bg-emerald-500/90 text-white",
      dotClassName: "bg-emerald-200",
    };
  }

  const normTier = (tier || journey?.subscription_tier || "free").toLowerCase();
  const hasPaidTier = normTier !== "free";
  const isExplicitlyActive =
    journey?.status === "in_progress" || journey?.status === "active" || Boolean(journey?.started);

  const rawUpdatedAt = journey?.last_updated_at || journey?.updated_at || journey?.started_at;

  const updatedAt = rawUpdatedAt ? new Date(rawUpdatedAt).getTime() : Number.NaN;

  const isPaused = Number.isFinite(updatedAt) && Date.now() - updatedAt > 1000 * 60 * 60 * 24 * 10;

  if (isPaused && progress > 0) {
    return {
      label: "Paused",
      className: "border-amber-300/40 bg-amber-500/90 text-white",
      dotClassName: "bg-amber-200",
    };
  }

  // A journey is Active if it has a paid plan, is marked active/in_progress, or has progress
  if (hasPaidTier || isExplicitlyActive || progress > 0) {
    return {
      label: "Active",
      className: "border-[#5ce8d4]/30 bg-[#0d7377]/90 text-white",
      dotClassName: "bg-[#70f1dd]",
    };
  }

  return {
    label: "Draft",
    className: "border-white/25 bg-slate-900/55 text-white backdrop-blur-md",
    dotClassName: "bg-slate-300",
  };
};

const tierHierarchy: Record<string, number> = {
  executive: 3,
  premium: 2,
  basic: 1,
  free: 0,
};

const resolveHighestTier = (...tiers: (string | null | undefined)[]): string => {
  let highest = "free";
  for (const t of tiers) {
    if (!t) continue;
    const norm = t.toLowerCase().trim();
    if ((tierHierarchy[norm] ?? -1) > (tierHierarchy[highest] ?? 0)) {
      highest = norm;
    }
  }
  return highest;
};

/**
 * Resolves the journey tier strictly per journey / per candidate:
 * 1. Primary: Direct subscription_tier from the `journeys` table row.
 * 2. Fallback: Candidate's own roster tier or journey-specific tier.
 * (Account-level plan is completely avoided).
 */
const resolveJourneyTier = ({
  dbJourneyTier,
  candRosterTier,
  journeyTiersTier,
}: {
  dbJourneyTier?: string | null;
  candRosterTier?: string | null;
  journeyTiersTier?: string | null;
}): string => {
  // 1. Primary check: If journeys table has an explicit paid tier, use it directly
  if (dbJourneyTier) {
    const norm = dbJourneyTier.toLowerCase().trim();
    if (norm !== "free" && (tierHierarchy[norm] ?? -1) > 0) {
      return norm;
    }
  }

  // 2. Fallback check: Candidate's own roster tier (from candidate profile)
  if (candRosterTier) {
    const norm = candRosterTier.toLowerCase().trim();
    if (norm !== "free" && (tierHierarchy[norm] ?? -1) > 0) {
      return norm;
    }
  }

  // 3. Fallback check: Journey-specific tier from PlanContext.journeyTiers
  if (journeyTiersTier) {
    const norm = journeyTiersTier.toLowerCase().trim();
    if ((tierHierarchy[norm] ?? -1) > 0) {
      return norm;
    }
  }

  return (dbJourneyTier || candRosterTier || "free").toLowerCase().trim();
};

export default function MyJourneysPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { profile, updateProfile } = useUserProfile();
  const planCtx = useContext(PlanContext);
  const { showToast } = useToast();
  const router = useRouter();
  const {
    candidates,
    setActiveCandidateId,
    activeCandidateId,
    activeCandidate,
    isMultiCandidate,
    updateCandidate,
  } = useCandidate();

  const [journeys, setJourneys] = useState<JourneyProgressRecord[]>([]);
  const [dbCandidates, setDbCandidates] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasFetched, setHasFetched] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [journeyFilters, setJourneyFilters] = useState<Record<string, string>>({
    category: "all",
    status: "all",
    plan: "all",
  });

  // Journey card customizations (name / cover) are stored per journey ROW:
  // profile.journeyCustomizations[<journeys.id>]. A row id belongs to exactly one card,
  // so renaming one candidate's journey can never rename another card. Only cards with
  // no DB row yet (profile fallback) use their canonical key. The candidate roster is
  // NOT touched: the card name is not the beneficiary's legal name (fullName feeds the
  // forms), and a parallel roster write rewrote profile_details and could undo this save.
  const customizationKeyFor = (canonicalKey: string, journeyId?: string) =>
    journeyId || canonicalKey || "";

  const handleUpdateJourneyName = useCallback(
    async (canonicalKey: string, newName: string, _candidateId?: string, journeyId?: string) => {
      const key = customizationKeyFor(canonicalKey, journeyId);
      if (!key) return;
      const existing = profile?.journeyCustomizations || {};
      updateProfile(
        {
          // Only this card's entry: the profile merge keeps every other card's entry.
          journeyCustomizations: {
            [key]: { ...existing[key], name: newName, updatedAt: new Date().toISOString() },
          },
        },
        { immediate: true, silent: true }
      );
      showToast("Journey name updated!", "success");
    },
    [profile?.journeyCustomizations, updateProfile, showToast]
  );

  const handleUpdateJourneyImage = useCallback(
    async (canonicalKey: string, file: File, _candidateId?: string, journeyId?: string) => {
      const key = customizationKeyFor(canonicalKey, journeyId);
      if (!key) return;
      try {
        const { url } = await uploadJourneyImage(file, "journey", key);
        if (url) {
          const existing = profile?.journeyCustomizations || {};
          updateProfile(
            {
              // Only this card's entry: the profile merge keeps every other card's entry.
              journeyCustomizations: {
                [key]: { ...existing[key], image: url, updatedAt: new Date().toISOString() },
              },
            },
            { immediate: true, silent: true }
          );
          showToast("Journey cover photo updated!", "success");
        }
      } catch (err) {
        console.error("Failed to upload journey image:", err);
        showToast("Failed to upload image. Please try again.", "error");
      }
    },
    [profile?.journeyCustomizations, updateProfile, showToast]
  );

  const [launcherModal, setLauncherModal] = useState<{
    isOpen: boolean;
    journeyCode: string;
    journeyName: string;
    journeyRoute: string;
  }>({
    isOpen: false,
    journeyCode: "IR-5",
    journeyName: "IR-5 Parents Visa",
    journeyRoute: ir5journeyHref,
  });

  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  const fetchJourneys = useCallback(async () => {
    if (!user?.id) {
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      // Primary: Query the journeys table directly to get all available journeys and their tiers for the logged-in user
      // Secondary / Fallback: Enriched step counts and user_profiles table
      const [journeysQueryRes, progressData, profileRes] = await Promise.all([
        supabase
          .from("journeys")
          .select(
            "id, journey_type, subscription_tier, completed_steps_count, total_steps_count, updated_at, filing_method, status"
          )
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false }),
        listUserJourneys(user.id).catch((err) => {
          console.warn("[my-journeys] listUserJourneys fallback:", err);
          return [] as JourneyProgressRecord[];
        }),
        supabase
          .from("user_profiles")
          .select("subscription_tier, profile_details")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      if (!isMounted.current) {
        return;
      }

      const rawDbJourneys = journeysQueryRes.data || [];
      const progressMap = new Map((progressData || []).map((p) => [p.id, p]));

      // Merge DB journeys with progress calculations while preserving journeys table as primary source of truth
      const mappedJourneys: JourneyProgressRecord[] = rawDbJourneys.map((raw: any) => {
        const enriched = progressMap.get(raw.id);
        return {
          id: raw.id,
          user_id: user.id,
          journey_id: raw.journey_type,
          subscription_tier: raw.subscription_tier || enriched?.subscription_tier || "free",
          status: raw.status || enriched?.status || "not_started",
          current_stage: enriched?.current_stage || 0,
          current_step: enriched?.current_step || 0,
          completed_steps: enriched?.completed_steps || [],
          completed_steps_count: enriched?.completed_steps_count || raw.completed_steps_count || 0,
          total_steps_count: enriched?.total_steps_count || raw.total_steps_count || 28,
          collapsed_steps: enriched?.collapsed_steps || {},
          role: enriched?.role || "both",
          filing_type: (raw.filing_method || enriched?.filing_type || "online") as any,
          document_checklist: enriched?.document_checklist || {},
          notes: enriched?.notes || {},
          started:
            raw.status === "in_progress" ||
            (raw.completed_steps_count || 0) > 0 ||
            enriched?.started ||
            false,
          started_at: enriched?.started_at || raw.updated_at || new Date().toISOString(),
          last_updated_at: raw.updated_at || enriched?.last_updated_at || new Date().toISOString(),
          updated_at: raw.updated_at,
          doc_uploads: enriched?.doc_uploads || {},
        };
      });

      // If progressData contained journeys not returned by direct query (edge cases), include them
      if (progressData && progressData.length > 0) {
        const existingIds = new Set(mappedJourneys.map((j) => j.id));
        for (const p of progressData) {
          if (!existingIds.has(p.id)) {
            mappedJourneys.push(p);
          }
        }
      }

      setJourneys(mappedJourneys);

      if (profileRes.data) {
        const candRoster = (profileRes.data.profile_details as any)?.candidates;
        if (Array.isArray(candRoster) && candRoster.length > 0) {
          setDbCandidates(candRoster);
        }
      }
    } catch (error) {
      console.error("Error fetching journeys:", error);

      if (isMounted.current) {
        showToast("Unable to load your journeys right now.", "error");
      }
    } finally {
      if (isMounted.current) {
        setHasFetched(true);
        setLoading(false);
      }
    }
  }, [user?.id, showToast]);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!user) {
      const redirectPath = `${window.location.pathname}${window.location.search}`;

      router.replace(`/login?redirectTo=${encodeURIComponent(redirectPath)}`);

      return;
    }

    if (user.id && !hasFetched) {
      fetchJourneys();
    }
  }, [user, user?.id, authLoading, router, fetchJourneys, hasFetched]);

  const visibleJourneys = useMemo(() => {
    const result: Array<{
      id: string;
      journey?: JourneyProgressRecord;
      progress: number;
      completedSteps: number;
      totalSteps: number;
      meta: JourneyMeta & {
        canonicalId: string;
        candidateId?: string;
        candidateBadge?: string;
        candidateRelation?: string;
        isCurrentActive?: boolean;
        journeyDbId?: string;
      };
      status: {
        label: string;
        className: string;
        dotClassName: string;
      };
      subscriptionTier: string;
      activity: string;
    }> = [];

    // ── 1. Render Each DB-backed Journey (1 Card Per DB Record) ──────────────
    // For multi-candidate visas (IR-5), map each journey row to its respective candidate profile
    const assignedCandidateIds = new Set<string>();

    journeys.forEach((j) => {
      const baseCategory = getBaseVisaCategory(j.journey_id);
      const canonical = normalizeJourneyId(j.journey_id);
      const meta = resolveJourneyMeta(j.journey_id);
      const isF4 = baseCategory === "F-4";
      const isMulti =
        (IR5_ENABLED && baseCategory === "IR-5") ||
        baseCategory === "IR-2" ||
        baseCategory === "CR-2" ||
        (F4_ENABLED && isF4);

      if (isMulti) {
        // Multi-candidate (IR-5) candidate resolution:
        // 1. The roster candidate whose CATEGORY SLOT maps to this journey key ("ir5" ->
        //    the IR-5 pool's slot 1, "ir5_candidate2" -> slot 2), whatever its account id.
        const owner = findCandidateForJourneyKey(candidates, j.journey_id);
        // Legacy rows without a roster owner: the id the key implied before slots existed,
        // unless a roster candidate (of any category) already uses that id.
        const candIdMatch = (j.journey_id || "").match(/candidate[-_]?(\d+)/i);
        const legacyId = candIdMatch ? `candidate-${candIdMatch[1]}` : null;
        const targetCandId =
          legacyId && !candidates.some((c) => c.id === legacyId) ? legacyId : null;

        // 2. Only consider candidates that are actually for IR-5 (or parents), NOT spouse/IR-1 candidates!
        const validIr5Candidates = candidates.filter((c) => {
          const cat = getBaseVisaCategory(c.visaCategory);
          if (baseCategory === "IR-5") {
            return (
              cat === "IR-5" ||
              c.relation === "Mother" ||
              c.relation === "Father" ||
              c.relation === "Stepparent" ||
              c.relation === "AdoptiveParent" ||
              (!c.visaCategory && c.relation !== "Spouse")
            );
          }
          if (baseCategory === "IR-2" || baseCategory === "CR-2") {
            return cat === "IR-2" || cat === "CR-2" || c.relation === "Child";
          }
          if (isF4) return cat === "F-4" || c.relation === "Sibling";
          return cat === baseCategory;
        });

        // 3. Look up matching candidate profile
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let cand: any = owner && !assignedCandidateIds.has(owner.id) ? owner : null;

        // 4. Unowned base journey (legacy "IR-5"): the first IR-5 candidate not yet assigned
        if (!cand && !candIdMatch) {
          cand = validIr5Candidates.find((c) => !assignedCandidateIds.has(c.id));
        }

        // 5. If still no candidate, synthesize fallback candidate profile with unique ID
        if (!cand) {
          const nextNum = assignedCandidateIds.size + 1;
          cand = {
            id: targetCandId || `candidate-${nextNum}`,
            label: `Candidate ${nextNum}`,
            relation:
              baseCategory === "IR-2" || baseCategory === "CR-2"
                ? "Child"
                : isF4
                  ? "Sibling"
                  : "Other",
            fullName: "",
            isPrimary: assignedCandidateIds.size === 0,
            tier: (j.subscription_tier as any) || "free",
          };
        }

        assignedCandidateIds.add(cand.id);

        // "Other" (and a missing relation) means the category's generic role: Parent for IR-5,
        // Sibling for F-4. Without this a sibling's card was labelled "Parent".
        const genericRelation = isF4 ? "Sibling" : "Parent";
        const formatCandidateRelation = (rel?: string) => {
          if (!rel) return "";
          if (rel === "AdoptiveParent") return "Adoptive Parent";
          if (rel === "Stepparent") return "Stepparent";
          if (rel === "Other") return genericRelation;
          return rel;
        };

        // Strictly isolated lookup per candidate & per journey row
        // NEVER look up generic "IR-5" or "ir5" as that bleeds across candidate cards!
        // The row id comes first (every save since Nov 2026 writes only that key). Older
        // saves keyed on the candidate id are read only for a REAL roster candidate: a
        // synthesized fallback id ("candidate-2") can equal another card's candidate and
        // would show that card's name here.
        const isRosterCandidate = candidates.some((c) => c.id === cand.id);
        const candCustom =
          profile?.journeyCustomizations?.[j.id] ||
          (isRosterCandidate
            ? profile?.journeyCustomizations?.[cand.id] ||
              profile?.journeyCustomizations?.[`ir5_${cand.id}`]
            : undefined);

        const formattedRel = formatCandidateRelation(cand.relation);
        const defaultLabel = cand.label || `Candidate ${assignedCandidateIds.size}`;
        const specificRel =
          formattedRel && formattedRel !== genericRelation && formattedRel !== "Other"
            ? formattedRel
            : null;

        const candName =
          candCustom?.name || cand.customName || cand.fullName || specificRel || defaultLabel;

        const cardImage = candCustom?.image || cand.avatarUrl || meta.image;

        const candRosterTier =
          cand.tier ||
          dbCandidates?.find((c) => c.id === cand.id)?.tier ||
          (profile as any)?.candidates?.find((c: any) => c.id === cand.id)?.tier;

        const candTier = resolveJourneyTier({
          dbJourneyTier: j.subscription_tier,
          candRosterTier,
          journeyTiersTier:
            planCtx?.journeyTiers?.[j.journey_id] ||
            planCtx?.journeyTiers?.[(j.journey_id || "").toLowerCase()],
        });

        const progress = getProgressPercent(j);
        const isCurrentActive =
          activeCandidateId === cand.id || (!activeCandidateId && cand.isPrimary);

        result.push({
          id: j.id,
          journey: j,
          progress,
          completedSteps: getCompletedSteps(j),
          totalSteps: getTotalSteps(j),
          meta: {
            ...meta,
            name: candName,
            image: cardImage,
            canonicalId: `ir5_${cand.id}`,
            candidateId: cand.id,
            candidateRelation: formattedRel || genericRelation,
            isCurrentActive: Boolean(isCurrentActive),
            journeyDbId: j.id,
          },
          status: getJourneyStatus(j, progress, candTier),
          subscriptionTier: candTier,
          activity: getActivityLabel(j),
        });
      } else {
        // Non-multi-candidate visa (IR-1, CR-1, K-1, B1/B2, F-1, etc.)
        const canonicalKey = baseCategory === "IR-1" ? `ir1_${j.id}` : j.journey_id || canonical;

        // ONLY match a candidate if their category matches this journey's baseCategory
        // or if baseCategory is IR-1 and candidate relation is "Spouse".
        // NEVER match an IR-5 parent candidate!
        // Matched on the category slot, so the second IR-2 child's card shows (and opens)
        // the second child, not the first one of the category.
        const candForJourney =
          findCandidateForJourneyKey(candidates, j.journey_id) ||
          (baseCategory === "IR-1" ? candidates.find((c) => c.relation === "Spouse") : null) ||
          null;

        // Strictly isolated lookup: journey DB ID first, then candidate ID, then canonical key
        const jCustom =
          profile?.journeyCustomizations?.[j.id] ||
          (candForJourney?.id ? profile?.journeyCustomizations?.[candForJourney.id] : undefined) ||
          profile?.journeyCustomizations?.[canonicalKey];

        const defaultCandName =
          candForJourney?.customName ||
          candForJourney?.fullName ||
          candForJourney?.label ||
          meta.name;

        // If no candidate matched, card name defaults to meta.name ("IR-1 Spouse Visa"),
        // NEVER to an IR-5 parent candidate!
        const customName = jCustom?.name || (candForJourney ? defaultCandName : meta.name);
        const customImage = jCustom?.image || candForJourney?.avatarUrl || meta.image;

        const candRosterTier =
          candForJourney?.tier ||
          (candForJourney ? dbCandidates?.find((c) => c.id === candForJourney.id)?.tier : null) ||
          (candForJourney
            ? (profile as any)?.candidates?.find((c: any) => c.id === candForJourney.id)?.tier
            : null);

        const jTier = resolveJourneyTier({
          dbJourneyTier: j.subscription_tier,
          candRosterTier,
          journeyTiersTier:
            planCtx?.journeyTiers?.[j.journey_id] ||
            planCtx?.journeyTiers?.[(j.journey_id || "").toLowerCase()],
        });

        const progress = getProgressPercent(j);
        const isCurrentActive =
          activeCandidate && candForJourney
            ? activeCandidate.id === candForJourney.id
            : baseCategory === "IR-1"
              ? activeCandidate && getBaseVisaCategory(activeCandidate.visaCategory) === "IR-1"
              : true;

        result.push({
          id: j.id,
          journey: j,
          progress,
          completedSteps: getCompletedSteps(j),
          totalSteps: getTotalSteps(j),
          meta: {
            ...meta,
            name: customName,
            image: customImage,
            canonicalId: canonicalKey,
            candidateId: candForJourney?.id,
            isCurrentActive: Boolean(isCurrentActive),
            journeyDbId: j.id,
          },
          status: getJourneyStatus(j, progress, jTier),
          subscriptionTier: jTier,
          activity: getActivityLabel(j),
        });
      }
    });

    // ── 2. Fallback for Profile-declared Visa ONLY if 0 DB journeys exist ──────
    const profileVisa = profile?.visaType || profile?.visaCategory;
    if (profileVisa && result.length === 0) {
      const baseCategory = getBaseVisaCategory(profileVisa);
      const isIr5 = IR5_ENABLED && baseCategory === "IR-5";
      const canonicalKey = isIr5
        ? "ir5"
        : baseCategory === "IR-1"
          ? "ir1"
          : profileVisa.toLowerCase();
      const meta = resolveJourneyMeta(profileVisa);
      const fbCustom =
        profile?.journeyCustomizations?.[canonicalKey] ||
        profile?.journeyCustomizations?.[profileVisa.toLowerCase()];

      const candForProfile = isIr5
        ? candidates.find((c) => c.isPrimary || c.id === "candidate-1") || candidates[0]
        : (baseCategory === "IR-1" ? candidates.find((c) => c.relation === "Spouse") : null) ||
          candidates.find((c) => getBaseVisaCategory(c.visaCategory) === baseCategory) ||
          null;

      const defaultCandName =
        candForProfile?.customName ||
        candForProfile?.fullName ||
        candForProfile?.label ||
        meta.name;

      const customName = fbCustom?.name || (candForProfile ? defaultCandName : meta.name);
      const customImage = fbCustom?.image || candForProfile?.avatarUrl || meta.image;

      const candRosterTier =
        candForProfile?.tier ||
        (candForProfile ? dbCandidates?.find((c) => c.id === candForProfile.id)?.tier : null);

      const fbTier = resolveJourneyTier({
        dbJourneyTier: null,
        candRosterTier,
        journeyTiersTier:
          planCtx?.journeyTiers?.[baseCategory] || planCtx?.journeyTiers?.[canonicalKey],
      });

      result.push({
        id: `profile_${canonicalKey}`,
        progress: 0,
        completedSteps: 0,
        totalSteps: canonicalKey === "ir1" ? 29 : 28,
        meta: {
          ...meta,
          name: customName,
          image: customImage,
          canonicalId: canonicalKey,
          candidateId: candForProfile?.id,
          isCurrentActive: false,
        },
        status: getJourneyStatus(null, 0, fbTier),
        subscriptionTier: fbTier,
        activity: "Not started",
      });
    }

    // ── 3. Deterministic Sort: Never allow cards to jump positions ─────────────
    const VISA_ORDER: Record<string, number> = {
      "ir-1": 1,
      ir1: 1,
      "ir-5": 2,
      ir5: 2,
      "ir-2": 2.5,
      ir2: 2.5,
      "cr-2": 2.6,
      cr2: 2.6,
      "f-4": 2.7,
      f4: 2.7,
      "cr-1": 3,
      cr1: 3,
      "k-1": 4,
      k1: 4,
      "b1/b2": 5,
      b1b2: 5,
      "f-1": 6,
      f1: 6,
    };

    const getCandidateSortIndex = (candId?: string): number => {
      if (!candId) return 0;
      const match = candId.match(/\d+/);
      return match ? parseInt(match[0], 10) : 999;
    };

    result.sort((a, b) => {
      const catA = (a.meta.code || a.meta.canonicalId || "").toLowerCase();
      const catB = (b.meta.code || b.meta.canonicalId || "").toLowerCase();
      const orderA = VISA_ORDER[catA] ?? 50;
      const orderB = VISA_ORDER[catB] ?? 50;

      if (orderA !== orderB) {
        return orderA - orderB;
      }

      // Same category: sort by candidate index (candidate-1 < candidate-2 < ...)
      const candA = getCandidateSortIndex(a.meta.candidateId);
      const candB = getCandidateSortIndex(b.meta.candidateId);
      if (candA !== candB) {
        return candA - candB;
      }

      // Fallback to deterministic string id comparison
      return a.id.localeCompare(b.id);
    });

    return result;
  }, [
    candidates,
    journeys,
    activeCandidateId,
    activeCandidate,
    profile,
    dbCandidates,
    planCtx?.journeyTiers,
  ]);

  const categoryOptions = useMemo(() => {
    const categories = Array.from(
      new Set(visibleJourneys.map((journey) => journey.meta.code || journey.meta.canonicalId))
    ).filter(Boolean);

    return [
      { value: "all", label: "All Categories" },
      ...categories.map((category) => ({
        value: category,
        label: category.replace(/^([a-z])/, (letter) => letter.toUpperCase()),
      })),
    ];
  }, [visibleJourneys]);

  const statusOptions = useMemo(() => {
    return [
      { value: "all", label: "All Statuses" },
      { value: "not_started", label: "Not Started" },
      { value: "in_progress", label: "In Progress" },
      { value: "completed", label: "Completed" },
    ];
  }, []);

  const planOptions = useMemo(() => {
    return [
      { value: "all", label: "All Plans" },
      { value: "basic", label: "Basic" },
      { value: "premium", label: "Premium" },
      { value: "executive", label: "Executive" },
    ];
  }, []);

  const journeyFilterFields = useMemo<FilterField[]>(
    () => [
      {
        key: "category",
        label: "Visa Category",
        options: categoryOptions,
        value: journeyFilters.category,
      },
      {
        key: "status",
        label: "Status",
        options: statusOptions,
        value: journeyFilters.status,
      },
      {
        key: "plan",
        label: "Plan",
        options: planOptions,
        value: journeyFilters.plan,
      },
    ],
    [categoryOptions, statusOptions, planOptions, journeyFilters]
  );

  const filteredJourneys = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return visibleJourneys.filter((journey) => {
      const category = journey.meta.code || journey.meta.canonicalId;
      const matchesCategory =
        journeyFilters.category === "all" ||
        category.toLowerCase() === journeyFilters.category.toLowerCase();
      const rawStatus = journey.journey?.status?.toLowerCase();
      const normalizedStatus =
        journey.progress >= 100
          ? "completed"
          : rawStatus === "in_progress" || rawStatus === "active"
            ? "in_progress"
            : rawStatus === "completed"
              ? "completed"
              : "not_started";
      const matchesStatus =
        journeyFilters.status === "all" || normalizedStatus === journeyFilters.status;
      const matchesPlan =
        journeyFilters.plan === "all" ||
        journey.subscriptionTier.toLowerCase() === journeyFilters.plan;
      const matchesSearch =
        !query ||
        [
          journey.meta.name,
          journey.meta.code,
          journey.meta.canonicalId,
          journey.journey?.journey_id,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));

      return matchesCategory && matchesStatus && matchesPlan && matchesSearch;
    });
  }, [visibleJourneys, searchQuery, journeyFilters]);

  const startNewJourney = () => {
    router.push("/visa-category");
  };

  const getJourneyUrl = (
    meta: JourneyMeta & {
      canonicalId: string;
      candidateId?: string;
      journeyDbId?: string;
    }
  ) => {
    let targetCandidateId = meta.candidateId;

    if (!targetCandidateId) {
      const baseCategory = getBaseVisaCategory(meta.code || meta.canonicalId);
      // Only a candidate of this journey's category pool; the journey page aligns the
      // rest (last used in the category, else its first candidate).
      const match =
        (activeCandidate && isSamePool(activeCandidate.visaCategory, baseCategory)
          ? activeCandidate
          : null) ||
        candidates.find((c) => isSamePool(c.visaCategory, baseCategory)) ||
        (baseCategory === "IR-1" ? candidates.find((c) => c.relation === "Spouse") : null) ||
        null;

      if (match?.id) {
        targetCandidateId = match.id;
      }
    }

    const separator = meta.route.includes("?") ? "&" : "?";
    let url = targetCandidateId
      ? `${meta.route}${separator}candidateId=${encodeURIComponent(targetCandidateId)}`
      : meta.route;

    if (meta.journeyDbId) {
      const sep = url.includes("?") ? "&" : "?";
      url = `${url}${sep}journeyId=${encodeURIComponent(meta.journeyDbId)}`;
    }

    return url;
  };

  const handleOpenJourney = (
    meta: JourneyMeta & {
      canonicalId: string;
      candidateId?: string;
      journeyDbId?: string;
    },
    e?: React.MouseEvent
  ) => {
    let targetCandidateId = meta.candidateId;

    // Safety fallback: if candidateId was not directly on meta, resolve the appropriate candidate
    if (!targetCandidateId) {
      const baseCategory = getBaseVisaCategory(meta.code || meta.canonicalId);
      // Only a candidate of this journey's category pool; the journey page aligns the
      // rest (last used in the category, else its first candidate).
      const match =
        (activeCandidate && isSamePool(activeCandidate.visaCategory, baseCategory)
          ? activeCandidate
          : null) ||
        candidates.find((c) => isSamePool(c.visaCategory, baseCategory)) ||
        (baseCategory === "IR-1" ? candidates.find((c) => c.relation === "Spouse") : null) ||
        null;

      if (match?.id) {
        targetCandidateId = match.id;
      }
    }

    if (targetCandidateId) {
      setActiveCandidateId(targetCandidateId);
    }

    const routeWithCandidate = getJourneyUrl(meta);

    // Support Ctrl+Click, Cmd+Click (Mac), or middle mouse click (button === 1) to open in a new tab
    if (e && (e.ctrlKey || e.metaKey || e.button === 1)) {
      window.open(routeWithCandidate, "_blank");
      return;
    }

    router.push(routeWithCandidate);
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center bg-background">
        <Loader size="md" />
      </div>
    );
  }

  return (
    <main className="relative overflow-hidden bg-background">
      {/* Background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="grid-bg absolute inset-0" />

        <div className="absolute -top-52 -left-44 h-[520px] w-[520px] rounded-full bg-[#14a0a6]/10 blur-[130px]" />

        <div className="absolute top-36 -right-52 h-[560px] w-[560px] rounded-full bg-[#32e0c4]/10 blur-[150px]" />

        <div className="absolute bottom-0 left-1/3 h-[400px] w-[400px] rounded-full bg-[#0d7377]/5 blur-[130px]" />

        <div className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-background/80 to-transparent" />
      </div>

      <div className="relative z-10">
        {/* HERO SECTION */}
        <section className="site-main-px relative mt-12 overflow-hidden bg-[#0A4F49] pt-8 pb-10 text-white sm:pt-10 sm:pb-20">
          {/* Decorative SVG */}
          <svg
            className="pointer-events-none absolute hidden md:block md:right-[200px] lg:right-[300px] bottom-14 h-[160px] w-[150px] opacity-[.14]"
            viewBox="160 70 840 850"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Compass Rings & Cardinal Ticks */}
            <circle
              cx="580"
              cy="520"
              r="370"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeDasharray="18 14"
            />
            <circle
              cx="580"
              cy="520"
              r="295"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              opacity="0.7"
            />
            <line
              x1="580"
              y1="125"
              x2="580"
              y2="165"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1="975"
              y1="520"
              x2="935"
              y2="520"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1="185"
              y1="520"
              x2="225"
              y2="520"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
            />

            {/* Sweeping Flight Trajectory */}
            <path
              d="M 210 730 C 310 380, 620 210, 910 250"
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray="24 18"
            />

            {/* Journey Waypoint Nodes */}
            <circle cx="245" cy="640" r="18" fill="currentColor" />
            <circle cx="245" cy="640" r="32" fill="none" stroke="currentColor" strokeWidth="5" />
            <circle cx="520" cy="295" r="16" fill="currentColor" />
            <circle cx="520" cy="295" r="28" fill="none" stroke="currentColor" strokeWidth="4" />

            {/* Destination Pin */}
            <g transform="translate(865, 165)">
              <path
                d="M45 0C20.1 0 0 20.1 0 45C0 78.8 45 120 45 120C45 120 90 78.8 90 45C90 20.1 69.9 0 45 0ZM45 62C35.6 62 28 54.4 28 45C28 35.6 35.6 28 45 28C54.4 28 62 35.6 62 45C62 54.4 54.4 62 45 62Z"
                fill="currentColor"
              />
            </g>

            {/* Rahvana Bird */}
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M236,880C228,876 222,867 222,860C222,854 229,840 237,832C244,824 270,806 281,801C284,800 296,794 300,792C307,789 328,781 348,774C352,772 358,770 360,770C361,769 364,768 366,768C367,768 370,767 371,766C372,766 376,764 380,763C383,762 387,761 390,760C392,760 397,758 401,757C405,756 413,754 418,753C424,751 429,750 430,750C432,750 448,740 452,735C454,734 458,730 462,728C482,713 509,687 523,667C529,659 529,657 523,657C518,657 500,652 492,648C487,646 474,640 469,637C449,626 418,594 404,570C400,564 399,562 389,556C359,535 336,510 321,479C307,452 300,426 300,400C300,383 301,378 306,374C311,370 319,373 326,381C327,383 330,386 331,387C332,389 333,390 333,390C333,391 335,394 338,398C340,403 342,406 342,407C342,407 344,411 346,416C348,421 352,429 354,434C356,440 358,445 359,446C359,448 361,452 363,457C365,462 367,469 369,472C371,476 372,480 372,481C372,481 373,484 374,486C377,493 378,496 379,500C380,502 383,507 384,511C386,514 387,517 387,518C387,518 388,521 390,525C392,529 394,533 395,535C397,540 397,541 402,550C421,585 441,608 468,626C475,631 496,642 498,642C498,642 500,643 502,643C509,646 526,650 532,650C535,650 535,650 541,639C544,632 546,626 546,626C546,625 546,624 547,623C548,622 552,609 557,591C563,564 561,527 551,502C540,474 522,455 487,434C485,433 465,423 462,421C454,418 432,409 421,405C417,403 412,401 410,400C409,400 405,398 403,397C398,396 393,393 382,388C368,382 366,381 361,378C358,376 356,375 355,375C355,375 352,374 350,372C347,371 345,369 344,368C308,347 280,314 266,276C263,267 258,251 257,245C256,242 254,236 254,233C249,216 247,184 248,161C249,142 252,136 259,132C269,127 278,135 293,159C311,187 325,207 337,220C339,223 344,229 347,232C366,254 396,279 416,290C419,291 422,293 424,294C428,297 442,303 451,308C462,313 471,317 476,319C490,325 493,326 502,331C507,333 516,338 520,340C525,343 531,346 533,347C540,351 550,358 560,365C566,369 572,374 573,375C580,380 602,402 609,412C620,427 622,430 630,446C635,457 637,462 643,480C646,488 649,504 653,525C659,563 660,567 668,567C671,567 673,566 675,566C676,565 677,564 678,564C680,564 710,541 728,525C732,522 744,511 754,501C779,477 785,472 798,464C816,454 834,449 854,452C869,454 879,458 892,469C898,474 902,476 913,477C935,480 943,482 943,485C942,487 935,491 930,492C921,494 907,500 894,507C880,515 866,529 858,544C852,555 846,567 846,569C846,570 846,571 845,572C845,572 843,576 842,581C839,589 838,592 835,600C835,602 833,606 832,610C831,615 826,630 822,640C810,675 776,713 739,732C735,734 731,737 730,737C729,738 721,742 714,744C678,758 649,762 609,760C585,759 577,758 568,757C521,751 463,751 439,757C434,758 402,783 383,800C377,805 370,810 368,813C359,820 353,825 340,836C312,859 289,874 269,880C261,883 242,883 236,880ZM259,873C275,872 299,859 323,840C328,836 334,831 337,829C339,826 348,819 355,813C366,803 377,794 395,780C396,778 398,777 399,776C400,775 403,773 406,770C415,763 417,761 409,763C406,764 398,767 391,769C373,773 378,772 340,785C336,786 332,787 331,788C330,788 328,789 326,790C308,797 285,807 276,812C248,829 231,848 231,861C231,866 237,873 243,874C245,874 247,874 248,875C248,875 250,875 251,874C252,874 256,874 259,873ZM652,751C666,749 677,747 683,745C697,741 700,740 711,736C717,734 723,731 725,730C726,730 727,729 728,729C728,729 731,728 733,726C736,724 738,723 739,723C740,723 759,710 766,704C774,697 788,683 791,678C798,669 804,659 804,659C804,658 805,657 805,656C807,654 816,632 820,622C821,617 823,612 823,611C824,610 826,603 828,596C830,589 833,579 835,574C837,568 839,562 840,561C840,560 841,557 842,556C842,555 843,553 844,552C856,529 871,512 888,502C897,497 911,490 914,489C923,488 921,485 911,485C900,484 895,481 884,473C874,466 870,463 860,461C848,458 829,459 816,464C797,472 785,481 746,520C739,527 730,535 726,538C722,541 715,546 710,551C679,575 669,579 661,574C652,568 650,562 643,521C635,473 625,446 601,414C593,404 573,384 561,375C548,365 523,350 510,344C508,343 505,341 504,341C489,333 476,327 475,327C474,327 471,326 468,324C464,323 459,320 455,318C411,299 383,280 352,248C325,221 316,208 282,157C266,133 260,132 257,154C255,168 257,210 260,222C260,224 262,229 262,234C265,245 268,257 273,269C274,272 276,276 276,277C279,287 291,309 301,321C309,332 337,357 340,357C341,357 344,359 347,361C350,363 357,367 362,369C376,376 392,384 392,384C393,384 396,385 399,387C405,390 424,398 432,401C435,402 441,404 446,407C452,409 456,411 457,411C457,411 459,412 461,412C462,413 468,416 474,419C489,426 491,427 498,431C536,456 554,479 565,519C567,526 567,529 567,554C567,581 567,589 563,600C562,601 562,604 561,606C561,609 559,615 557,620C555,626 552,632 552,633C552,635 549,639 547,643C545,647 544,650 544,651C545,651 552,651 559,651C594,651 625,641 668,615C673,612 678,609 679,609C680,608 683,607 686,605C691,602 694,602 694,604C694,605 678,617 667,624C654,633 636,642 627,646C596,656 584,659 556,660L538,660L534,666C530,672 530,673 522,682C518,686 513,692 511,695C507,699 488,718 481,723C474,729 462,738 460,740C457,742 454,745 455,745C455,746 463,745 472,745C492,743 529,745 557,748C576,750 595,752 602,752C612,753 645,752 652,751ZM390,545C390,544 390,543 389,542C386,537 378,518 371,501C369,495 365,486 363,482C362,477 359,470 357,466C356,462 353,455 351,450C349,445 347,440 347,438C335,406 319,380 312,381C310,381 309,382 309,388C308,395 309,420 310,424C311,425 312,429 312,431C312,433 314,438 314,440C315,442 317,447 318,449C324,472 342,502 359,520C374,536 390,549 390,545Z"
            />
          </svg>

          <div className="relative z-10 mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-end sm:gap-8">
            {/* Header Content */}
            <div className="min-w-0 flex-1">
              <h1 className="text-[clamp(2rem,7vw,2.75rem)] leading-tight font-semibold tracking-[-0.04em] text-white sm:text-5xl lg:text-[3.6rem] lg:leading-[1.05]">
                My Journeys
              </h1>

              <p className="mt-5 max-w-5xl text-sm leading-6 text-white/90 sm:text-[15.5px] sm:leading-7 md:text-base">
                Continue your active journeys, review your progress and manage every immigration
                journey from one secure workspace.
              </p>
            </div>

            {/* CTA */}
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-none sm:gap-3">
              <Button
                onClick={startNewJourney}
                className="group h-10 w-full border border-white/45 bg-white px-4 text-sm font-semibold text-[#0a4f49] shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f0faf9] hover:shadow-lg dark:border-white/25 dark:bg-surface-raised dark:text-strong dark:hover:bg-surface-raised/90 sm:h-11 sm:w-auto sm:px-5"
              >
                <Plus className="mr-2 h-4 w-4 transition-transform duration-300 group-hover:rotate-90" />
                Start New Journey
              </Button>
            </div>
          </div>
        </section>

        {/* Journey content */}
        <section className="site-main-px relative z-20 -mt-8 pb-24 sm:-mt-10">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 flex flex-row gap-4 sm:items-center">
              <div className="relative flex-1">
                <div className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">
                  <Search className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  suppressHydrationWarning
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="w-full rounded-xl border border-line bg-card py-3 pr-4 pl-10 text-sm shadow-[0_10px_30px_-12px_rgba(22,48,44,0.12)] transition-all outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 sm:py-4"
                  placeholder="Search by journey name, type, or candidate name..."
                />
              </div>

              <FilterPanel
                fields={journeyFilterFields}
                onFilterChange={(filters) => setJourneyFilters(filters)}
                itemCount={filteredJourneys.length}
                totalCount={visibleJourneys.length}
                title="Filter Journeys"
                align="right"
              />
            </div>

            {loading && journeys.length === 0 ? (
              <JourneyCardsSkeleton />
            ) : (
              <AnimatePresence mode="popLayout">
                {filteredJourneys.length === 0 ? (
                  <EmptyJourneyState
                    onStartJourney={startNewJourney}
                    isFiltered={
                      Boolean(searchQuery.trim()) ||
                      Object.values(journeyFilters).some((value) => value !== "all")
                    }
                    onClearFilters={() => {
                      setSearchQuery("");
                      setJourneyFilters({ category: "all", status: "all", plan: "all" });
                    }}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredJourneys.map(
                      (
                        {
                          id,
                          progress,
                          completedSteps,
                          totalSteps,
                          meta,
                          status,
                          subscriptionTier,
                          activity,
                        },
                        index
                      ) => (
                        <motion.div
                          key={id}
                          layout
                          initial={{
                            opacity: 0,
                            y: 20,
                          }}
                          animate={{
                            opacity: 1,
                            y: 0,
                          }}
                          exit={{
                            opacity: 0,
                            scale: 0.98,
                          }}
                          transition={{
                            duration: 0.35,
                            delay: index * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="group h-full"
                        >
                          <JourneyCard
                            progress={progress}
                            completedSteps={completedSteps}
                            totalSteps={totalSteps}
                            meta={meta}
                            status={status}
                            subscriptionTier={subscriptionTier}
                            activity={activity}
                            isMultiCandidate={false}
                            candidateCount={0}
                            href={getJourneyUrl(meta)}
                            onOpen={(e) => handleOpenJourney(meta, e)}
                            onUpdateJourneyName={(newName) =>
                              handleUpdateJourneyName(
                                meta.canonicalId,
                                newName,
                                meta.candidateId,
                                id
                              )
                            }
                            onUpdateJourneyImage={(file) =>
                              handleUpdateJourneyImage(meta.canonicalId, file, meta.candidateId, id)
                            }
                          />
                        </motion.div>
                      )
                    )}
                  </div>
                )}
              </AnimatePresence>
            )}
          </div>
        </section>

        {/* New-style Candidate Profile Launcher Modal (commented out for now - each beneficiary card is shown individually) */}
        {/*
        <CandidateProfileLauncherModal
          isOpen={launcherModal.isOpen}
          onClose={() => setLauncherModal((prev) => ({ ...prev, isOpen: false }))}
          journeyCode={launcherModal.journeyCode}
          journeyName={launcherModal.journeyName}
          journeyRoute={launcherModal.journeyRoute}
          candidates={candidates}
          journeys={journeys}
        />
        */}
      </div>
    </main>
  );
}

interface JourneyCardProps {
  progress: number;
  completedSteps: number;
  totalSteps: number;
  meta: JourneyMeta & {
    canonicalId: string;
    candidateId?: string;
    candidateBadge?: string;
    candidateRelation?: string;
    isCurrentActive?: boolean;
    customName?: string;
    customImage?: string;
  };
  status: {
    label: string;
    className: string;
    dotClassName: string;
  };
  subscriptionTier?: string;
  activity: string;
  candidateCount?: number;
  isMultiCandidate?: boolean;
  href?: string;
  onOpen: (e?: React.MouseEvent) => void;
  onUpdateJourneyName?: (newName: string) => Promise<void> | void;
  onUpdateJourneyImage?: (file: File) => Promise<void> | void;
}

function JourneyCard({
  progress,
  completedSteps,
  totalSteps,
  meta,
  status,
  subscriptionTier = "free",
  activity,
  candidateCount,
  isMultiCandidate,
  href,
  onOpen,
  onUpdateJourneyName,
  onUpdateJourneyImage,
}: JourneyCardProps) {
  const isPaid = subscriptionTier && subscriptionTier.toLowerCase() !== "free";
  const hasCandidates = Boolean(isMultiCandidate && candidateCount && candidateCount > 0);
  const isActiveJourney =
    status.label === "Active" ||
    status.label === "Completed" ||
    status.label === "Paused" ||
    progress > 0 ||
    isPaid ||
    hasCandidates;

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(meta.name);
  const [imgSrc, setImgSrc] = useState(meta.image);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNameInput(meta.name);
  }, [meta.name]);

  useEffect(() => {
    setImgSrc(meta.image);
  }, [meta.image]);

  const isUnoptimized = Boolean(
    imgSrc &&
    (imgSrc.startsWith("data:") ||
      imgSrc.startsWith("blob:") ||
      imgSrc.startsWith("/api/") ||
      imgSrc.includes("/api/journey/media"))
  );

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMenuOpen]);

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setIsEditingName(false);
      setNameInput(meta.name);
      return;
    }
    setIsEditingName(false);
    if (onUpdateJourneyName) {
      await onUpdateJourneyName(trimmed);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    try {
      if (onUpdateJourneyImage) {
        await onUpdateJourneyImage(file);
      }
    } finally {
      setIsUploadingImage(false);
      e.target.value = "";
    }
  };

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Open ${meta.name}`}
      onClick={(e) => {
        const target = e.target as HTMLElement | SVGElement | null;
        if (
          target?.closest?.("button") ||
          target?.closest?.("input") ||
          isEditingName ||
          isUploadingImage ||
          isMenuOpen
        ) {
          return;
        }
        onOpen(e);
      }}
      onAuxClick={(e) => {
        if (e.button === 1) {
          const target = e.target as HTMLElement | SVGElement | null;
          if (
            target?.closest?.("button") ||
            target?.closest?.("input") ||
            isEditingName ||
            isUploadingImage ||
            isMenuOpen
          ) {
            return;
          }
          onOpen(e);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          if (!isEditingName) {
            event.preventDefault();
            onOpen();
          }
        }
      }}
      className={`group relative flex h-full cursor-pointer flex-col gap-0 overflow-hidden rounded-3xl border p-0 backdrop-blur-xl transition-all duration-500 hover:-translate-y-1.5 focus-visible:ring-2 focus-visible:ring-[#14a0a6]/50 focus-visible:outline-none ${
        isActiveJourney
          ? meta.isCurrentActive
            ? "border-[#0d7377]/40 bg-card/90 shadow-[0_20px_60px_rgba(13,115,119,0.18)] ring-2 ring-[#0d7377]/25 hover:border-[#0d7377]/60 hover:shadow-[0_28px_70px_rgba(13,115,119,0.24)]"
            : "border-border/80 bg-card/75 shadow-[0_18px_55px_rgba(15,61,63,0.08)] hover:border-[#14a0a6]/30 hover:shadow-[0_28px_70px_rgba(13,115,119,0.16)]"
          : "border-line/70 bg-muted/60 opacity-60 shadow-xs grayscale-[0.75] hover:border-line hover:opacity-95 hover:shadow-[0_18px_50px_rgba(15,61,63,0.1)] hover:grayscale-0"
      }`}
    >
      {/* Native clickable link overlay so Ctrl+click, Cmd+click, and middle-click open in a new tab */}
      {href && !isEditingName && (
        <a
          href={href}
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 z-0"
          onClick={(e) => {
            if (!e.ctrlKey && !e.metaKey && e.button !== 1) {
              e.preventDefault();
              onOpen(e);
            }
          }}
        />
      )}

      {/* Hidden File Input for Cover Photo */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={handleImageFileChange}
      />

      {/* Image */}
      <div
        className={`relative h-58 overflow-hidden ${
          isActiveJourney ? "bg-brand-soft" : "bg-muted"
        }`}
      >
        <Image
          src={imgSrc}
          alt={`${meta.name} journey cover`}
          fill
          unoptimized={isUnoptimized}
          onError={() => {
            const fallback = resolveJourneyMeta(meta.canonicalId || meta.code || "IR-1").image;
            if (imgSrc !== fallback) {
              setImgSrc(fallback);
            }
          }}
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className={`object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06] ${
            !isActiveJourney
              ? "opacity-80 grayscale-[0.5] group-hover:opacity-100 group-hover:grayscale-0"
              : ""
          }`}
        />

        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            isActiveJourney
              ? "bg-linear-to-t from-[#062f31]/90 via-[#083e41]/25 to-slate-950/10"
              : "bg-linear-to-t from-slate-950/85 via-slate-900/35 to-slate-950/15"
          }`}
        />

        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            isActiveJourney
              ? "bg-linear-to-br from-[#0d7377]/15 via-transparent to-[#32e0c4]/10"
              : "bg-transparent"
          }`}
        />

        {/* Upload Spinner Overlay */}
        {isUploadingImage && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
          </div>
        )}

        {/* Image badges and quick options menu */}
        <div className="absolute top-4 right-4 left-4 z-10 flex items-center justify-between gap-2">
          {!(isMultiCandidate && candidateCount && candidateCount > 0) ? (
            <div className="flex items-center gap-2">
              <JourneyPlanBadge tier={subscriptionTier} iconOnly={true} />
              {meta.code && (
                <Badge className="rounded-full border border-white/25 bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-white shadow-lg backdrop-blur-md">
                  {meta.code}
                </Badge>
              )}
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-1.5">
            {/* {isMultiCandidate && candidateCount && candidateCount > 0 ? (
              <Badge className="rounded-full border border-brand/40 bg-slate-950/70 px-2.5 py-1 text-[10px] font-semibold text-teal-300 shadow-lg backdrop-blur-md hover:bg-slate-950/80">
                <Users className="mr-1 h-3 w-3 text-teal-300" />
                {candidateCount} {candidateCount === 1 ? "Profile" : "Profiles"}
              </Badge>
            ) : null} */}

            {/* Quick Actions Dropdown Menu */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsMenuOpen((prev) => !prev);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                title="Journey options"
                className={`flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-slate-950/70 text-white shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:border-brand/40 hover:bg-[#0d7377] active:scale-95 ${
                  isMenuOpen
                    ? "border-brand/40 bg-[#0d7377] opacity-100 ring-2 ring-teal-400/40"
                    : "opacity-85 sm:opacity-0 sm:group-hover:opacity-100"
                }`}
              >
                <MoreVertical className="h-3.5 w-3.5 text-teal-300" />
              </button>

              <AnimatePresence>
                {isMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: -4 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    className="absolute top-full right-0 z-30 mt-1.5 min-w-[175px] rounded-2xl border border-white/20 bg-slate-950/95 p-1.5 shadow-2xl backdrop-blur-xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onPointerDown={(e) => e.stopPropagation()}
                      disabled={isUploadingImage}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-teal-500/20 hover:text-white disabled:opacity-50"
                    >
                      <Camera className="h-3.5 w-3.5 text-teal-300" />
                      <span>Change cover</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsMenuOpen(false);
                        setNameInput(meta.name);
                        setIsEditingName(true);
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-teal-500/20 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5 text-teal-300" />
                      <span>Rename journey</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Image title & rename option */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-5">
          {isEditingName ? (
            <div
              className="flex items-center gap-1.5 rounded-xl border border-teal-400/40 bg-slate-950/85 p-1.5 shadow-lg backdrop-blur-md"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveName();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setIsEditingName(false);
                  }
                }}
                placeholder="Journey name"
                className="flex-1 rounded-lg border border-teal-400/30 bg-slate-900/90 px-2.5 py-1 text-sm font-semibold text-white placeholder-slate-400 focus:ring-2 focus:ring-teal-400/50 focus:outline-none"
                autoFocus
              />
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSaveName();
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0d7377] text-white transition-colors hover:bg-[#14a0a6]"
                title="Save Name"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsEditingName(false);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-700 text-slate-300 transition-colors hover:bg-slate-600"
                title="Cancel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2">
                <h2
                  title={meta.name}
                  className="line-clamp-1 text-xl font-semibold tracking-[-0.02em] text-white md:text-[1.35rem]"
                >
                  {href ? (
                    <a
                      href={href}
                      onClick={(e) => {
                        if (!e.ctrlKey && !e.metaKey && e.button !== 1) {
                          e.preventDefault();
                          onOpen(e);
                        }
                      }}
                      className="hover:underline focus:outline-none"
                    >
                      {meta.name}
                    </a>
                  ) : (
                    meta.name
                  )}
                </h2>
              </div>
            </div>
          )}
        </div>
      </div>

      <CardContent className="relative flex flex-1 flex-col px-4 pt-2 pb-2.5">
        {/* Decorative card glow */}
        {/* {isActiveJourney && (
          <div className="pointer-events-none absolute -top-20 -right-16 h-40 w-40 rounded-full bg-[#32e0c4]/8 blur-3xl" />
        )} */}

        {/* Progress block / Multi-Candidate Profile summary */}
        {isMultiCandidate && candidateCount && candidateCount > 0 ? (
          <div className="relative mt-1 flex items-center justify-between rounded-[20px] border border-primary/10 bg-linear-to-br from-brand-soft to-card p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-text shadow-xs">
                <Users className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-strong">
                  {candidateCount} Beneficiary {candidateCount === 1 ? "Profile" : "Profiles"}
                </p>
                <p className="mt-0.5 text-[11px] text-subtle">
                  Select a profile to view progress
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-brand-text transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              Launch <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        ) : (
          <div className="my-0.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Progress
                </span>
                <span
                  className={`text-[13px] font-bold tracking-tight ${
                    isActiveJourney ? "text-brand-text" : "text-default"
                  }`}
                >
                  {progress}%
                </span>
              </div>

              <p className="text-[11px] font-medium text-subtle">
                <span className="font-semibold text-default">{completedSteps}</span>
                <span className="text-faint">/{totalSteps} steps</span>
              </p>
            </div>

            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-soft">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{
                  duration: 0.8,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`relative h-full rounded-full ${
                  isActiveJourney
                    ? "bg-linear-to-r from-[#0a5a5d] via-[#0d7377] to-[#32e0c4]"
                    : "bg-linear-to-r from-slate-400 to-slate-500"
                }`}
              >
                <div className="absolute inset-0 bg-linear-to-b from-white/25 to-transparent" />
              </motion.div>
            </div>
          </div>
        )}

        {/* Activity */}
        {/* <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex min-w-0 items-center gap-2.5 text-xs text-subtle">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                isActiveJourney ? "bg-[var(--hcb-e8f6f6)] text-[var(--hcf-0d7377)]" : "bg-surface-sunken text-subtle"
              }`}
            >
              {progress >= 100 ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Clock3 className="h-4 w-4" />
              )}
            </span>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
                Last updated
              </p>
              <p className="truncate font-medium text-default">{activity}</p>
            </div>
          </div>

          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-all duration-300 group-hover:translate-x-0.5 ${
              isActiveJourney
                ? "bg-[#0d7377] shadow-[0_8px_20px_rgba(13,115,119,0.22)] group-hover:bg-[#0a5a5d] group-hover:shadow-[0_10px_26px_rgba(13,115,119,0.3)]"
                : "bg-slate-400 shadow-sm group-hover:bg-[#0d7377]"
            }`}
          >
            <ArrowRight className="h-4 w-4" />
          </span>
        </div> */}
      </CardContent>
    </Card>
  );
}

interface EmptyJourneyStateProps {
  onStartJourney: () => void;
  isFiltered?: boolean;
  onClearFilters?: () => void;
}

function EmptyJourneyState({
  onStartJourney,
  isFiltered = false,
  onClearFilters,
}: EmptyJourneyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{
        duration: 0.35,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-card/85 shadow-[0_24px_70px_rgba(15,61,63,0.08)] backdrop-blur-xl"
    >
      {/* Subtle decorative glow */}
      <div className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-[#32e0c4]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-[#0d7377]/5 blur-3xl" />

      <div className="relative flex flex-col items-center px-6 py-14 text-center sm:px-10 sm:py-16 lg:py-20">
        {/* Icon */}
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/10 bg-brand-soft text-brand-text shadow-sm">
          <Route className="h-6 w-6" />
        </div>

        {/* Content */}
        <div className="mt-6 max-w-xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-brand-text uppercase">
            {isFiltered ? "No matching journeys" : "No journeys yet"}
          </p>

          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.035em] text-strong sm:text-3xl">
            {isFiltered
              ? "Try a different search or filter"
              : "Start your first immigration journey"}
          </h2>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-subtle sm:text-base">
            {isFiltered
              ? "No journeys match the current criteria. Clear them to see all of your saved journeys."
              : "Select your visa category and receive a clear, step-by-step roadmap for your immigration process."}
          </p>
        </div>

        {/* Action */}
        <Button
          onClick={isFiltered ? onClearFilters : onStartJourney}
          className="group mt-8 h-12 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-[0_12px_28px_rgba(13,115,119,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-[0_16px_34px_rgba(13,115,119,0.28)]"
        >
          {isFiltered ? "Clear Search & Filters" : "Start Your First Journey"}
          <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
        </Button>

        <p className="mt-4 text-xs text-faint">
          You can save your progress and continue anytime.
        </p>
      </div>
    </motion.div>
  );
}

function JourneyCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <Card
          key={index}
          className="relative flex h-full flex-col gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card/75 p-0 shadow-[0_18px_55px_rgba(15,61,63,0.08)]"
        >
          {/* Image skeleton */}
          <div className="relative h-58 overflow-hidden bg-muted/70">
            <div className="absolute inset-0 animate-pulse bg-linear-to-r from-line/60 via-surface-sunken/80 to-line/60" />

            {/* Top badges */}
            <div className="absolute top-4 right-4 left-4 z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 animate-pulse rounded-full bg-surface-raised/70" />
                <div className="h-5 w-14 animate-pulse rounded-full bg-surface-raised/60" />
              </div>
              <div className="h-7 w-7 animate-pulse rounded-full bg-surface-raised/70" />
            </div>

            {/* Bottom Title */}
            <div className="absolute right-5 bottom-4 left-5">
              <div className="h-6 w-36 animate-pulse rounded-lg bg-surface-raised/75" />
            </div>
          </div>

          {/* Compact Progress Content skeleton */}
          <CardContent className="relative flex flex-1 flex-col px-4 pt-2 pb-2.5">
            <div className="my-0.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="h-3 w-12 animate-pulse rounded-full bg-line" />
                  <div className="h-3.5 w-7 animate-pulse rounded-full bg-line" />
                </div>
                <div className="h-3 w-16 animate-pulse rounded-full bg-line" />
              </div>

              <div className="h-1.5 w-full animate-pulse rounded-full bg-[var(--hcb-dceeed)]/80" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

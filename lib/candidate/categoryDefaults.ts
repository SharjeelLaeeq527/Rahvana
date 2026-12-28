// lib/candidate/categoryDefaults.ts
// Default relation + colour of a category pool's first candidate. Client-safe, shared by
// post-payment provisioning and the pricing page (legacy candidates rebuilt from a journey
// row), so both name an unlabelled candidate the same way.

import type { CandidateProfile, CandidateRelation } from "@/types/candidate";

/** Defaults for a pool's first candidate, by journey base category (IR-1 values are the fallback). */
export function primaryCandidateDefaults(canonicalVisa: string): {
  relation: CandidateRelation;
  colorTag: CandidateProfile["colorTag"];
} {
  if (canonicalVisa === "IR-5") return { relation: "Other", colorTag: "purple" };
  if (canonicalVisa === "IR-2") return { relation: "Child", colorTag: "blue" };
  if (canonicalVisa === "F-4") return { relation: "Sibling", colorTag: "amber" };
  if (canonicalVisa === "F-1 Student Visa") {
    return { relation: "Student", colorTag: "teal" };
  }
  return { relation: "Spouse", colorTag: "emerald" };
}

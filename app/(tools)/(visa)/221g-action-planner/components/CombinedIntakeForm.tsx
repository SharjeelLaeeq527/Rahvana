"use client";

import { useEffect, useRef, useState, useCallback, useMemo, type ReactNode } from "react";
import { IR5_ENABLED, IR2_ENABLED } from "@/lib/feature-flags";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CircleHelp,
  CopyIcon,
  FileText,
  ListChecks,
  Info,
  MapPin,
  ChevronDown,
  Search,
  FileDown,
  RotateCcw,
  ArrowRight,
  Check,
} from "lucide-react";
// import { Checkbox } from "@/components/ui/checkbox";
import Actual221GFormChecker from "./Actual221GFormChecker";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import { NarrativeModal } from "./NarrativeModal";
import {
  FormData,
  FormSelections,
  TwentyTwoOneGDraft,
  TwentyTwoOneGResult,
  STANDALONE_221G_DRAFT_KEY,
  STANDALONE_221G_STORAGE_KEY,
  getJourney221gDraftKey,
} from "../types/221g";
import { classifySituation } from "../utils/classifier";
import { ConfirmationModal } from "@/app/components/shared/ConfirmationModal";
import { useAuth } from "@/app/context/AuthContext";
import { save221gCase } from "@/lib/supabase/twentyTwoOneG";
import { useToast } from "@/app/components/shared/ToastProvider";
import { ResultGate } from "@/app/components/entitlements/ResultGate";
import { escapeHtml } from "@/lib/security/sanitize";
import type { ToolModeProps } from "@/types/tool-mode";
import { useResolveToolMode } from "@/lib/hooks/useResolveToolMode";
import { useUserProfile } from "@/app/context/UserProfileContext";
import FieldLabel from "@/app/components/shared/FieldLabel";

interface CombinedIntakeFormProps extends ToolModeProps {
  onSubmit?: (data: FormData, selectedItems: FormSelections) => void;
  onSaveToProfile?: () => Promise<void>;
  initialData?: FormData | null;
  initialSelections?: FormSelections | null;
  initialStep?: number;
  initialOutputs?: {
    actionPlan: string;
    checklist: string;
  } | null;
  smartModeEnabled?: boolean;
  onProgressChange?: (draft: TwentyTwoOneGDraft) => void;
  onReset?: () => void;
  /**
   * Inside the shared ToolLayout the bench is already the card: drop this form's own card chrome
   * and its Start Over / What's this? buttons (the page header has Start Fresh and What's this?).
   */
  bare?: boolean;
  /** Bump this number to open the "What's this?" welcome modal from outside the form. */
  welcomeRequest?: number;
}

// ── Step 1 form styling: one height and border for every control ──
// Input builds its classes with a template string (no class merging), so overrides use "!".
const INPUT_BASE =
  "h-11! rounded-lg! border-line! bg-surface-raised! text-sm! shadow-none focus:ring-primary/20!";
const INPUT_CLASS = `${INPUT_BASE} px-3!`;
const DROPDOWN_TRIGGER =
  "h-11 min-h-11 rounded-lg border-line bg-surface-raised text-sm font-normal text-strong shadow-none hover:border-line-strong";

/** One labelled group of fields: title and helper on the left, fields on the right (stacks on mobile). */
function CaseSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-x-10 gap-y-4 py-6 md:grid-cols-[200px_minmax(0,1fr)]">
      <div>
        <h3 className="text-sm font-semibold text-strong">{title}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-subtle">{description}</p>
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

// Steps matching the reference HTML wizard
const STEPS = [
  { id: 1, label: "Case Basics" },
  { id: 2, label: "Replicate Checklist" },
  { id: 3, label: "Review & Generate" },
  { id: 4, label: "Export Packet" },
];

const EMBASSY_OPTIONS = [
  // Pakistan
  {
    value: "U.S. Embassy Islamabad",
    label: "U.S. Embassy Islamabad",
    country: "Pakistan",
  },
  {
    value: "U.S. Consulate Karachi",
    label: "U.S. Consulate Karachi",
    country: "Pakistan",
  },
  {
    value: "U.S. Consulate Lahore",
    label: "U.S. Consulate Lahore",
    country: "Pakistan",
  },
  // India
  {
    value: "U.S. Embassy New Delhi",
    label: "U.S. Embassy New Delhi",
    country: "India",
  },
  {
    value: "U.S. Consulate Mumbai",
    label: "U.S. Consulate Mumbai",
    country: "India",
  },
  {
    value: "U.S. Consulate Chennai",
    label: "U.S. Consulate Chennai",
    country: "India",
  },
  {
    value: "U.S. Consulate Hyderabad",
    label: "U.S. Consulate Hyderabad",
    country: "India",
  },
  {
    value: "U.S. Consulate Kolkata",
    label: "U.S. Consulate Kolkata",
    country: "India",
  },
  // Bangladesh
  {
    value: "U.S. Embassy Dhaka",
    label: "U.S. Embassy Dhaka",
    country: "Bangladesh",
  },
  // Sri Lanka
  {
    value: "U.S. Embassy Colombo",
    label: "U.S. Embassy Colombo",
    country: "Sri Lanka",
  },
  // Nepal
  {
    value: "U.S. Embassy Kathmandu",
    label: "U.S. Embassy Kathmandu",
    country: "Nepal",
  },
  // Philippines
  {
    value: "U.S. Embassy Manila",
    label: "U.S. Embassy Manila",
    country: "Philippines",
  },
  // Mexico
  {
    value: "U.S. Embassy Mexico City",
    label: "U.S. Embassy Mexico City",
    country: "Mexico",
  },
  {
    value: "U.S. Consulate Guadalajara",
    label: "U.S. Consulate Guadalajara",
    country: "Mexico",
  },
  {
    value: "U.S. Consulate Monterrey",
    label: "U.S. Consulate Monterrey",
    country: "Mexico",
  },
  {
    value: "U.S. Consulate Ciudad Juarez",
    label: "U.S. Consulate Ciudad Juarez",
    country: "Mexico",
  },
  // UK
  {
    value: "U.S. Embassy London",
    label: "U.S. Embassy London",
    country: "United Kingdom",
  },
  // Germany
  {
    value: "U.S. Embassy Berlin",
    label: "U.S. Embassy Berlin",
    country: "Germany",
  },
  {
    value: "U.S. Consulate Frankfurt",
    label: "U.S. Consulate Frankfurt",
    country: "Germany",
  },
  {
    value: "U.S. Consulate Munich",
    label: "U.S. Consulate Munich",
    country: "Germany",
  },
  // France
  {
    value: "U.S. Embassy Paris",
    label: "U.S. Embassy Paris",
    country: "France",
  },
  // Canada
  {
    value: "U.S. Embassy Ottawa",
    label: "U.S. Embassy Ottawa",
    country: "Canada",
  },
  {
    value: "U.S. Consulate Toronto",
    label: "U.S. Consulate Toronto",
    country: "Canada",
  },
  {
    value: "U.S. Consulate Montreal",
    label: "U.S. Consulate Montreal",
    country: "Canada",
  },
  {
    value: "U.S. Consulate Vancouver",
    label: "U.S. Consulate Vancouver",
    country: "Canada",
  },
  // China
  {
    value: "U.S. Embassy Beijing",
    label: "U.S. Embassy Beijing",
    country: "China",
  },
  {
    value: "U.S. Consulate Shanghai",
    label: "U.S. Consulate Shanghai",
    country: "China",
  },
  {
    value: "U.S. Consulate Guangzhou",
    label: "U.S. Consulate Guangzhou",
    country: "China",
  },
  {
    value: "U.S. Consulate Chengdu",
    label: "U.S. Consulate Chengdu",
    country: "China",
  },
  // South Korea
  {
    value: "U.S. Embassy Seoul",
    label: "U.S. Embassy Seoul",
    country: "South Korea",
  },
  // Japan
  {
    value: "U.S. Embassy Tokyo",
    label: "U.S. Embassy Tokyo",
    country: "Japan",
  },
  {
    value: "U.S. Consulate Osaka",
    label: "U.S. Consulate Osaka",
    country: "Japan",
  },
  // Nigeria
  {
    value: "U.S. Embassy Abuja",
    label: "U.S. Embassy Abuja",
    country: "Nigeria",
  },
  {
    value: "U.S. Consulate Lagos",
    label: "U.S. Consulate Lagos",
    country: "Nigeria",
  },
  // Egypt
  {
    value: "U.S. Embassy Cairo",
    label: "U.S. Embassy Cairo",
    country: "Egypt",
  },
  // Saudi Arabia
  {
    value: "U.S. Embassy Riyadh",
    label: "U.S. Embassy Riyadh",
    country: "Saudi Arabia",
  },
  {
    value: "U.S. Consulate Jeddah",
    label: "U.S. Consulate Jeddah",
    country: "Saudi Arabia",
  },
  // UAE
  {
    value: "U.S. Embassy Abu Dhabi",
    label: "U.S. Embassy Abu Dhabi",
    country: "UAE",
  },
  {
    value: "U.S. Consulate Dubai",
    label: "U.S. Consulate Dubai",
    country: "UAE",
  },
  // Brazil
  {
    value: "U.S. Embassy Brasilia",
    label: "U.S. Embassy Brasilia",
    country: "Brazil",
  },
  {
    value: "U.S. Consulate Sao Paulo",
    label: "U.S. Consulate Sao Paulo",
    country: "Brazil",
  },
  // Colombia
  {
    value: "U.S. Embassy Bogota",
    label: "U.S. Embassy Bogota",
    country: "Colombia",
  },
  // Ghana
  {
    value: "U.S. Embassy Accra",
    label: "U.S. Embassy Accra",
    country: "Ghana",
  },
  // Ethiopia
  {
    value: "U.S. Embassy Addis Ababa",
    label: "U.S. Embassy Addis Ababa",
    country: "Ethiopia",
  },
  // Kenya
  {
    value: "U.S. Embassy Nairobi",
    label: "U.S. Embassy Nairobi",
    country: "Kenya",
  },
];

const VISA_TYPES = [
  { value: "Immigrant", label: "Immigrant" },
  { value: "Nonimmigrant", label: "Nonimmigrant" },
];

const VISA_CATEGORIES = [
  { value: "IR-1", label: "IR-1 (Immediate Relative Spouse)" },
  // IR-5 is hidden on production (see lib/feature-flags) until it launches.
  ...(IR5_ENABLED ? [{ value: "IR-5", label: "IR-5 (Immediate Relative Parent)" }] : []),
  ...(IR2_ENABLED ? [{ value: "IR-2", label: "IR-2 (Immediate Relative - Child)" }] : []),
  { value: "F-4", label: "F-4 (Family 4th Preference - Sibling)" },
  // { value: "IR-5", label: "IR-5 (Immediate Relative - Parent)" },
  // { value: "CR-1", label: "CR-1 (Conditional Resident - Spouse)" },
  // { value: "F-1", label: "F-1 (Family 1st Preference)" },
  // { value: "F-2A", label: "F-2A (Family 2nd Preference)" },
  // { value: "F-3", label: "F-3 (Family 3rd Preference)" },
  // { value: "F-4", label: "F-4 (Family 4th Preference)" },
  // { value: "K-1", label: "K-1 (Fiancé(e))" },
  // { value: "K-3", label: "K-3 (Spouse of U.S. Citizen)" },
  // { value: "B-1/B-2", label: "B-1/B-2 (Tourist/Business)" },
  // { value: "F-1-student", label: "F-1 (Student)" },
  // { value: "other", label: "Other (specify below)" },
];

const CEAC_STATUSES = [
  { value: "Refused", label: "Refused" },
  { value: "Administrative Processing", label: "Administrative Processing" },
  { value: "Issued", label: "Issued" },
  { value: "Ready", label: "Ready" },
  { value: "Other", label: "Other" },
];

const EMPTY_FORM: FormData = {
  visaType: "",
  visaCategory: "",
  visaTypeOther: "",
  interviewDate: "",
  consularPost: "",
  ceacStatus: "",
  caseNumber: "",
  beneficiaryName: "",
  passportNumber: "",
  dateOfBirth: "",
};

export default function CombinedIntakeForm({
  onSubmit,
  // onSaveToProfile,
  initialData,
  initialSelections,
  initialStep,
  initialOutputs,
  smartModeEnabled = false,
  mode: propMode,
  journeyContext: propContext,
  onProgressChange,
  onReset,
  bare = false,
  welcomeRequest = 0,
}: CombinedIntakeFormProps) {
  const { isJourney, journeyContext, journeyTier } = useResolveToolMode({
    mode: propMode,
    journeyContext: propContext,
  });

  const { profile, updateProfile } = useUserProfile();

  const effectiveDraftKey = useMemo(() => {
    if (isJourney && journeyContext?.journeySlug) {
      return getJourney221gDraftKey(journeyContext.journeySlug, journeyContext.candidateId);
    }
    return STANDALONE_221G_DRAFT_KEY;
  }, [isJourney, journeyContext]);

  // Synchronously compute initial state on first mount to prevent race conditions & hydration loss
  const getInitialState = useCallback((): {
    step: number;
    formData: FormData;
    selectedItems: FormSelections;
    outputs: { actionPlan: string; checklist: string } | null;
  } => {
    // 1. If explicit props passed with data
    if (
      (initialData && Object.keys(initialData).length > 0) ||
      (initialSelections && Object.keys(initialSelections).length > 0)
    ) {
      return {
        step: typeof initialStep === "number" ? initialStep : 1,
        formData: { ...EMPTY_FORM, ...(initialData || {}) },
        selectedItems: initialSelections || {},
        outputs: initialOutputs || null,
      };
    }

    // 2. Try loading isolated draft from localStorage
    if (typeof window !== "undefined") {
      try {
        const draftJson = localStorage.getItem(effectiveDraftKey);
        if (draftJson) {
          const draft: TwentyTwoOneGDraft = JSON.parse(draftJson);
          if (draft && (draft.formData || draft.selectedItems)) {
            return {
              step:
                typeof initialStep === "number"
                  ? initialStep
                  : typeof draft.currentStep === "number"
                    ? draft.currentStep
                    : 1,
              formData: { ...EMPTY_FORM, ...(draft.formData || {}) },
              selectedItems: draft.selectedItems || {},
              outputs: draft.outputs || null,
            };
          }
        }
      } catch (e) {
        console.warn("Could not parse 221g draft from localStorage:", e);
      }

      // 3. If standalone and user is logged in, check profile DB
      if (!isJourney && profile?.standalone221gDraft?.formData) {
        const draft = profile.standalone221gDraft;
        return {
          step:
            typeof initialStep === "number"
              ? initialStep
              : (draft.currentStep ?? 1),
          formData: { ...EMPTY_FORM, ...(draft.formData || {}) },
          selectedItems: draft.selectedItems || {},
          outputs: draft.outputs || null,
        };
      }

      // 4. If standalone and completed result exists, restore
      if (!isJourney) {
        try {
          const cachedResult = localStorage.getItem(STANDALONE_221G_STORAGE_KEY);
          if (cachedResult) {
            const parsed: TwentyTwoOneGResult = JSON.parse(cachedResult);
            if (parsed?.formData) {
              return {
                step: typeof initialStep === "number" ? initialStep : 4,
                formData: { ...EMPTY_FORM, ...(parsed.formData || {}) },
                selectedItems: parsed.selectedItems || {},
                outputs: {
                  actionPlan: parsed.actionPlan || "",
                  checklist: parsed.checklist || "",
                },
              };
            }
          } else if (profile?.standalone221gResult?.formData) {
            const res = profile.standalone221gResult;
            return {
              step: typeof initialStep === "number" ? initialStep : 4,
              formData: { ...EMPTY_FORM, ...(res.formData || {}) },
              selectedItems: res.selectedItems || {},
              outputs: {
                actionPlan: res.actionPlan || "",
                checklist: res.checklist || "",
              },
            };
          }
        } catch (e) {}
      }
    }

    return {
      step: typeof initialStep === "number" ? initialStep : 1,
      formData: { ...EMPTY_FORM, ...(initialData || {}) },
      selectedItems: initialSelections || {},
      outputs: initialOutputs || null,
    };
  }, [initialData, initialSelections, initialStep, initialOutputs, effectiveDraftKey, isJourney, profile]);

  const [currentStep, setCurrentStep] = useState<number>(() => getInitialState().step);
  const [formData, setFormData] = useState<FormData>(() => getInitialState().formData);
  const [selected221gItems, setSelected221gItems] = useState<FormSelections>(
    () => getInitialState().selectedItems
  );

  const [outputs, setOutputs] = useState<{
    actionPlan: string;
    checklist: string;
    // coverLetter: string;
  } | null>(() => getInitialState().outputs);

  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [showWelcome, setShowWelcome] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  // The page header's "What's this?" button opens the same welcome modal.
  useEffect(() => {
    if (welcomeRequest > 0) setShowWelcome(true);
  }, [welcomeRequest]);
  const [dobError, setDobError] = useState<string | null>(null);
  const [caseNumberError, setCaseNumberError] = useState<string | null>(null);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  // Embassy combobox state
  const [embassySearchText, setEmbassySearchText] = useState(formData.consularPost ?? "");
  const [showEmbassySuggestions, setShowEmbassySuggestions] = useState(false);
  const embassyRef = useRef<HTMLDivElement>(null);

  const { user } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("hide221gWelcome");
      if (!saved) setShowWelcome(true);
    }
  }, []);

  const lastSavedSnapshotRef = useRef<string>("");

  // Auto-save draft progress on changes (guarded by serialized snapshot comparison)
  useEffect(() => {
    const currentSnapshot = JSON.stringify({
      currentStep,
      formData,
      selected221gItems,
      outputs,
    });
    if (lastSavedSnapshotRef.current === currentSnapshot) return;
    lastSavedSnapshotRef.current = currentSnapshot;

    const draftPayload: TwentyTwoOneGDraft = {
      currentStep,
      formData,
      selectedItems: selected221gItems,
      outputs,
      updatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(effectiveDraftKey, JSON.stringify(draftPayload));
      onProgressChange?.(draftPayload);

      // Save to Supabase user_profiles if in standalone mode and user is logged in
      if (!isJourney && updateProfile) {
        updateProfile({ standalone221gDraft: draftPayload }, { silent: true });
      }

      // Also auto-save to user_221g_cases table if user is authenticated and has basic details
      if (
        user &&
        (formData.visaType ||
          formData.visaCategory ||
          formData.interviewDate ||
          formData.consularPost)
      ) {
        save221gCase(user.id, formData, selected221gItems).catch((err) => {
          console.warn("Background save221gCase error:", err);
        });
      }
    } catch (e) {
      console.warn("Error auto-saving 221g draft:", e);
    }
  }, [
    currentStep,
    formData,
    selected221gItems,
    outputs,
    effectiveDraftKey,
    onProgressChange,
    isJourney,
    updateProfile,
    user,
  ]);

  // Close embassy dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (embassyRef.current && !embassyRef.current.contains(e.target as Node)) {
        setShowEmbassySuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Sync embassySearchText when formData.consularPost changes externally
  useEffect(() => {
    setEmbassySearchText(formData.consularPost ?? "");
  }, [formData.consularPost]);

  const filteredEmbassies = EMBASSY_OPTIONS.filter(
    (e) =>
      e.label.toLowerCase().includes(embassySearchText.toLowerCase()) ||
      e.country.toLowerCase().includes(embassySearchText.toLowerCase())
  );

  const handleStartWizard = () => {
    if (dontShowAgain) {
      localStorage.setItem("hide221gWelcome", "true");
    }
    setShowWelcome(false);
  };

  const handleCloseWelcome = () => {
    if (dontShowAgain && typeof window !== "undefined") {
      localStorage.setItem("hide221gWelcome", "true");
    }
    setShowWelcome(false);
  };

  const handleField = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const goNext = () => setCurrentStep((s) => Math.min(s + 1, 4));
  const goBack = () => setCurrentStep((s) => Math.max(s - 1, 1));

  const handleGenerate = () => {
    // Generate outputs based on the logic from the reference JS
    const actionPlan = generateActionPlan();
    const packetChecklist = generatePacketChecklist();
    // const coverLetter = generateCoverLetter();

    const newOutputs = {
      actionPlan,
      checklist: packetChecklist,
      // coverLetter,
    };

    setOutputs(newOutputs);
    setCurrentStep(4);
    onSubmit?.(formData, selected221gItems);

    const resultPayload: TwentyTwoOneGResult = {
      actionPlan,
      checklist: packetChecklist,
      formData,
      selectedItems: selected221gItems,
      updatedAt: new Date().toISOString(),
    };

    try {
      // Clear draft once complete
      localStorage.removeItem(effectiveDraftKey);

      // In standalone mode, persist final result to standalone keys
      if (!isJourney) {
        localStorage.setItem(STANDALONE_221G_STORAGE_KEY, JSON.stringify(resultPayload));
        localStorage.removeItem(STANDALONE_221G_DRAFT_KEY);
        if (updateProfile) {
          updateProfile(
            {
              standalone221gResult: resultPayload,
              standalone221gDraft: undefined,
            },
            { silent: true }
          );
        }
      }
    } catch (e) {
      console.warn("Error persisting 221g completed result:", e);
    }
  };

  const resetWizard = () => {
    try {
      localStorage.removeItem(effectiveDraftKey);
      if (!isJourney) {
        localStorage.removeItem(STANDALONE_221G_STORAGE_KEY);
        localStorage.removeItem(STANDALONE_221G_DRAFT_KEY);
        if (updateProfile) {
          updateProfile(
            {
              standalone221gDraft: undefined,
              standalone221gResult: undefined,
            },
            { silent: true }
          );
        }
      }
    } catch (e) {
      console.warn("Error clearing 221g progress:", e);
    }

    setFormData(EMPTY_FORM);
    setSelected221gItems({});
    setOutputs(null);
    setCurrentStep(1);
    setShowResetModal(false);
    onReset?.();
    showToast("221(g) Action Planner reset successfully.", "info");
  };

  const selectedBooleanKeys = Object.entries(selected221gItems)
    .filter(([, value]) => typeof value === "boolean" && value)
    .map(([key]) => key);

  const smartClassification = smartModeEnabled
    ? classifySituation(formData, selectedBooleanKeys)
    : null;

  const validateDob = (value: string): string | null => {
    if (!value) return null; // DOB is optional
    const dob = new Date(value);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(dob.getTime())) return "Please enter a valid date.";
    if (dob >= today) return "Date of Birth must be in the past.";
    const minAge = 1;
    const minDate = new Date(today);
    minDate.setFullYear(today.getFullYear() - minAge);
    if (dob > minDate) return "Beneficiary must be at least 1 year old.";
    const maxAge = 120;
    const maxDate = new Date(today);
    maxDate.setFullYear(today.getFullYear() - maxAge);
    if (dob < maxDate) return "Please enter a valid Date of Birth.";
    return null;
  };

  const handleDobChange = (value: string) => {
    handleField("dateOfBirth", value);
    setDobError(validateDob(value));
  };

  const validateCaseNumber = (value: string): string | null => {
    if (!value) return null;
    if (!/^[A-Z]{3}[0-9]{10}$/i.test(value)) {
      return "Must be exactly 3 letters followed by 10 digits (e.g. ISL2024123456 or IOE0923456789).";
    }
    return null;
  };

  useEffect(() => {
    setCaseNumberError(formData.caseNumber ? validateCaseNumber(formData.caseNumber) : null);
  }, [formData.caseNumber]);

  const formatDate = (d: string) => {
    if (!d) return "-";
    return new Date(d).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // ──────────────────────────────────────────────
  // GENERATORS (Translated from app.js)
  // ──────────────────────────────────────────────

  const getMethod = (key: string) => {
    const cl = selected221gItems;
    if (
      [
        "i864_affidavit",
        "i864_petitioner",
        "i864_joint_sponsor",
        "i864a",
        "i134",
        "i864w",
        "tax_1040",
        "w2",
        "irs_transcript",
        "proof_citizenship",
        "domicile",
      ].includes(key)
    ) {
      if (cl.i864_online && cl.i864_courier) return "Courier / Online (CEAC)";
      if (cl.i864_online) return "Online (CEAC)";
      if (cl.i864_courier) return "Courier";
    }
    if (key === "medical_examination") return "Panel Physician";
    if (key === "dna_test") return "DNA Lab/Clinic";
    if (key === "other") return "As Instructed";
    return "Courier";
  };

  const generateActionPlan = () => {
    const cb = formData;
    const cl = selected221gItems;

    let plan = `# 221(g) ACTION PLAN\n\n`;
    plan += `Generated: ${new Date().toLocaleDateString()}\n`;
    plan += `For: ${cb.beneficiaryName || "Beneficiary"}\n`;
    plan += `Case: ${cb.caseNumber || "Not provided"}\n\n`;

    if (smartModeEnabled && smartClassification && smartClassification.length > 0) {
      plan += `\n## SMART INSIGHT SUMMARY\n\n`;
      smartClassification.forEach((classification) => {
        plan += `### Scenario: ${classification.description}\n\n`;
        plan += `**Recommended next steps:**\n`;
        classification.nextSteps.forEach((step: string, i: number) => {
          plan += `${i + 1}. ${step}\n`;
        });
        plan += `\n`;
      });
    }

    plan += `## SUMMARY\n\n`;
    // Contextual summary based on CEAC status and selected items
    const isAdminOnly =
      !cl.passport &&
      !cl.medical_examination &&
      !cl.i864_affidavit &&
      !cl.nadra_family_reg &&
      !cl.nadra_birth_cert &&
      !cl.nadra_marriage_cert &&
      !cl.nikah_nama &&
      !cl.nadra_divorce_cert &&
      !cl.us_divorce_decree &&
      !cl.death_certificate &&
      !cl.police_certificate &&
      !cl.english_translation &&
      !cl.dna_test &&
      !cl.other &&
      cl.admin_processing;
    const isAdminProcessingStatus = cb.ceacStatus?.toLowerCase().includes("administrative");

    if (isAdminOnly || isAdminProcessingStatus) {
      plan += `Your case is currently under Administrative Processing following the visa interview on ${formatDate(cb.interviewDate)} at ${cb.consularPost}. Under INA Section 221(g), additional review is being conducted before a final decision can be made. No additional documents have been specifically requested at this time, you are advised to monitor your CEAC status and wait for further instructions from the embassy.\n\n`;
    } else {
      plan += `Your visa interview on ${formatDate(cb.interviewDate)} at ${cb.consularPost} resulted in a temporary hold under INA Section 221(g). The consular officer requires the documents listed below before a final decision can be made. This is NOT a permanent denial.\n\n`;

      if (smartModeEnabled && smartClassification && smartClassification.length > 0) {
        plan += `**Specific Situations Identified:**\n`;
        smartClassification.forEach((cls) => {
          plan += `- ${cls.description}\n`;
        });
        plan += `\n`;
      }
    }

    const docItemCount = Object.entries(cl).filter(([, v]) => typeof v === "boolean" && v).length;
    if (docItemCount > 0) {
      if (!smartModeEnabled || (smartClassification && smartClassification.length === 0)) {
        plan += `Based on your checklist, the following items have been identified:\n`;
      }
      if (cl.i864_affidavit) plan += `- Financial sponsorship documents (I-864 package)\n`;
      if (cl.passport) plan += `- Your passport for visa placement\n`;
      if (cl.medical_examination) plan += `- Completed medical examination\n`;
      if (cl.nadra_family_reg || cl.nadra_birth_cert || cl.nadra_marriage_cert || cl.nikah_nama) {
        plan += `- Civil/NADRA registration documents, ${cl.nadra_family_reg_name || cl.nadra_family_reg ? `Family Registration Certificate` : ""} ${cl.nadra_birth_cert ? `, Birth Certificate` : ""} ${cl.nadra_marriage_cert ? `, Marriage Certificate` : ""} ${cl.nikah_nama ? `, Nikkah Nama` : ""}\n`;
      }
      if (cl.police_certificate)
        plan += `- Police certificate, ${cl.police_certificate_country || "[INFORMATION MISSING - please go back and specify country]"}\n`;
      // if (cl.english_translation) plan += `- Certified English translations\n`;
      if (cl.dna_test) plan += `- DNA test\n`;
      if (cl.admin_processing) plan += `- Administrative processing (no action needed from you)\n`;
      plan += `\n`;
    }

    plan += `## IMMEDIATE NEXT STEPS\n\n`;

    if (
      cl.passport ||
      cl.medical_examination ||
      cl.i864_affidavit ||
      cl.nadra_family_reg ||
      cl.nadra_birth_cert ||
      cl.nadra_marriage_cert ||
      cl.nikah_nama ||
      cl.nadra_divorce_cert ||
      cl.english_translation ||
      cl.dna_test ||
      (cl.other && cl.other_details)
    ) {
      plan += `**⇨ Gather Documents by Provider**\n\n`;
      plan += `| Document | Who Provides | Method | Additional Info |\n`;
      plan += `|---|---|---|---|\n`;
    }

    // Beneficiary docs
    if (cl.passport)
      plan += `| Passport (original) | Beneficiary | ${getMethod("passport")} | At least 6 mos validity |\n`;
    if (cl.medical_examination)
      plan += `| Medical examination results | Beneficiary | ${getMethod("medical_examination")} | DS-2054, sealed by panel physician |\n`;
    if (cl.police_certificate)
      plan += `| Police certificate | Beneficiary | ${getMethod("police_certificate")} | ${cl.police_certificate_country || "[INFORMATION MISSING - specify country]"} |\n`;
    if (
      cl.nadra_birth_cert_beneficiary ||
      (cl.nadra_birth_cert && !cl.nadra_birth_cert_beneficiary && !cl.nadra_birth_cert_petitioner)
    ) {
      plan += `| NADRA Birth Certificate | Beneficiary | ${getMethod("nadra_birth_cert")} | Original |\n`;
    }
    if (cl.nadra_family_reg) {
      plan += `| NADRA Family Registration Certificate | Beneficiary | ${getMethod("nadra_family_reg")} | ${cl.nadra_family_reg_name ? `For: ${cl.nadra_family_reg_name}` : "[INFORMATION MISSING - specify person]"} |\n`;
    }
    if (cl.nadra_marriage_cert)
      plan += `| NADRA Marriage Certificate | Beneficiary | ${getMethod("nadra_marriage_cert")} | Original |\n`;
    if (cl.nikah_nama)
      plan += `| Nikah Nama | Beneficiary | ${getMethod("nikah_nama")} | Original (with MRC & CNIC) |\n`;
    if (cl.nadra_divorce_cert_beneficiary)
      plan += `| NADRA Divorce Certificate | Beneficiary | ${getMethod("nadra_divorce_cert")} | Original |\n`;
    if (cl.death_certificate) {
      plan += `| Death Certificate | Beneficiary | ${getMethod("death_certificate")} | ${cl.death_certificate_name || "[INFORMATION MISSING - specify person]"} |\n`;
    }

    // Petitioner docs
    if (cl.i864_affidavit || cl.i864_petitioner) {
      const sponsorName = cl.i864_petitioner_name ? ` (${cl.i864_petitioner_name})` : "";
      plan += `| I-864 Affidavit of Support${sponsorName} | Petitioner | ${getMethod("i864_petitioner")} | Signed and dated |\n`;
      if (cl.irs_transcript)
        plan += `| IRS Tax Transcript | Petitioner | ${getMethod("irs_transcript")} | Year(s): ${cl.i864_tax_years ? cl.i864_tax_years : "Most recent"} |\n`;
      else if (cl.tax_1040)
        plan += `| Signed IRS Form 1040 | Petitioner | ${getMethod("tax_1040")} | Year(s): ${cl.i864_tax_years ? cl.i864_tax_years : "Most recent"} |\n`;
      else
        plan += `| Tax and financial evidence | Petitioner | ${getMethod("tax_1040")} | Year(s): ${cl.i864_tax_years ? cl.i864_tax_years : "Most recent"} |\n`;

      if (cl.w2)
        plan += `| W-2 Tax Statements | Petitioner | ${getMethod("w2")} | For specified tax year(s) |\n`;
      if (cl.proof_citizenship)
        plan += `| Proof of U.S. Status | Petitioner | ${getMethod("proof_citizenship")} | Citizenship or LPR status |\n`;
      if (cl.domicile)
        plan += `| Proof of U.S. domicile | Petitioner | ${getMethod("domicile")} | Lease, bills, etc. |\n`;
    }
    if (cl.i864a) {
      plan += `| I-864A Contract | Household Member | ${getMethod("i864a")} | ${cl.i864_household_member_name ? `With: ${cl.i864_household_member_name}` : "Signed by both"} |\n`;
    }
    if (cl.us_divorce_decree)
      plan += `| U.S. Divorce Decree | Petitioner | ${getMethod("us_divorce_decree")} | Original or certified copy |\n`;
    if (cl.nadra_birth_cert_petitioner)
      plan += `| NADRA Birth Certificate | Petitioner | ${getMethod("nadra_birth_cert_petitioner")} | Original |\n`;
    if (cl.nadra_divorce_cert_petitioner)
      plan += `| NADRA Divorce Certificate | Petitioner | ${getMethod("nadra_divorce_cert_petitioner")} | Original |\n`;

    // Joint sponsor
    if (cl.i864_joint_sponsor) {
      const jsName = cl.i864_joint_sponsor_name ? ` (${cl.i864_joint_sponsor_name})` : "";
      plan += `| I-864 Affidavit of Support${jsName} | Joint Sponsor | ${getMethod("i864_joint_sponsor")} | Signed and dated |\n`;
      plan += `| Tax and financial evidence | Joint Sponsor | ${getMethod("tax_1040")} | Year(s): ${cl.i864_tax_years ? cl.i864_tax_years : "Most recent"} |\n`;
      plan += `| Proof of U.S. Status/Domicile | Joint Sponsor | ${getMethod("domicile")} | Citizenship/LPR and address proof |\n`;
    }

    if (
      cl.passport ||
      cl.medical_examination ||
      cl.i864_affidavit ||
      cl.nadra_family_reg ||
      cl.nadra_birth_cert ||
      cl.nadra_marriage_cert ||
      cl.nikah_nama ||
      cl.nadra_divorce_cert ||
      cl.english_translation ||
      cl.dna_test ||
      (cl.other && cl.other_details)
    ) {
      plan += `\n`;
    }

    if (cl.english_translation) {
      plan += `**⇨ Prepare Translations**\n`;
      if (cl.english_translation_document) {
        plan += `   You indicated that English translations are required for: ${cl.english_translation_document}. All translations must be certified and include a statement of translator competency.\n\n`;
      } else {
        plan += `You indicated that English translations are required, but you did not specify any documents. Please review and update the form to include the documents that require English translation.\n\n`;
      }
    }
    // else {
    //   plan += `   If any documents are not in English, they must be accompanied by certified English translations.\n\n`;
    // }

    plan += `**⇨ Assemble Your Packet**\n`;
    plan += `   Organize documents in the order shown in the Packet Assembly Checklist. Place the cover letter first, followed by a copy of your 221(g) letter.\n\n`;

    plan += `**⇨ Submit Per Embassy Instructions**\n`;
    plan += `   Follow the submission method specified on your 221(g) letter. Most embassies use designated courier services. Do NOT mail documents directly to the embassy unless instructed.\n\n`;

    plan += `**⇨ Track and Wait**\n`;
    plan += `   After submission, check your CEAC status regularly at https://ceac.state.gov/CEACStatTracker/Status.aspx. Administrative processing duration varies by case and cannot be predicted. If your case enters administrative processing, additional security checks may be required, and timing is outside embassy control.\n\n`;
    plan += `   Source: U.S. Department of State - https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/administrative-processing-information.html\n\n`;

    if (
      cl.passport ||
      cl.medical_examination ||
      cl.i864_affidavit ||
      cl.nadra_family_reg ||
      cl.nadra_birth_cert ||
      cl.nadra_marriage_cert ||
      cl.nikah_nama ||
      cl.nadra_divorce_cert ||
      cl.english_translation ||
      cl.dna_test ||
      (cl.other && cl.other_details)
    ) {
      plan += `## DOCUMENT-BY-DOCUMENT INSTRUCTIONS\n\n`;
    }
    if (cl.passport) {
      plan += `### Passport\n`;
      plan += `**What to submit:** Original passport with at least 6 months validity beyond intended U.S. entry date.\n`;
      plan += `**Who provides:** Beneficiary\n`;
      plan += `**How to prepare:** Submit via courier service as instructed on your 221(g) letter. Keep photocopies for your records.\n`;
      plan += `**Common mistakes to avoid:**\n`;
      plan += `- Submitting an expired or nearly-expired passport\n`;
      plan += `- Sending passport via regular mail instead of designated courier\n\n`;
    }

    if (cl.medical_examination) {
      plan += `### Medical Examination\n`;
      plan += `**What to submit:** Completed DS-2054 form (sealed) from a panel physician.\n`;
      plan += `**Who provides:** Beneficiary\n`;
      plan += `**How to prepare:** Schedule with a U.S. embassy-approved panel physician. They will provide sealed results.\n`;
      plan += `**Common mistakes to avoid:**\n`;
      plan += `- Using a non-panel physician\n`;
      plan += `- Opening the sealed envelope\n\n`;
    }

    if (cl.i864_affidavit) {
      plan += `### I-864 Affidavit of Support Package\n\n`;
      if (smartModeEnabled && cl.i864_sponsor_structure) {
        plan += `**Sponsor structure selected:** ${cl.i864_sponsor_structure.replace(/-/g, " ")}\n`;
        if (cl.i864_petitioner_name) {
          plan += `**Petitioner:** ${cl.i864_petitioner_name}\n`;
        }
        if (cl.i864_joint_sponsor_name) {
          plan += `**Joint Sponsor:** ${cl.i864_joint_sponsor_name}\n`;
        }
        if (cl.i864_household_member_name) {
          plan += `**Household Member:** ${cl.i864_household_member_name}\n`;
        }
        if (cl.i864_tax_years) {
          plan += `**Tax years noted:** ${cl.i864_tax_years}\n`;
        }
        plan += `\n`;
      }
      plan += `**Expected submissions:**\n`;

      plan += `1. Form I-864 Affidavit of Support (signed and dated)\n`;
      plan += `   - Complete all sections\n`;
      plan += `   - Sign in blue ink\n`;
      plan += `   - Date within 6 months of submission\n`;
      plan += `   - Source: https://www.uscis.gov/i-864\n\n`;

      if (cl.i864a) {
        plan += `2. Form I-864A Contract Between Sponsor and Household member\n`;
        plan += `   - Signed by both sponsor and household member\n`;
        plan += `   - Source: https://www.uscis.gov/i-864a\n\n`;
      }

      plan += `3. Tax Evidence (for each sponsor):\n`;
      if (cl.irs_transcript) {
        plan += `   - **IRS Tax Return Transcript (as requested):** Order at https://www.irs.gov/individuals/get-transcript\n`;
        plan += `     - Tax year(s): ${cl.i864_tax_years || "most recent 3 years"}\n`;
      } else if (cl.tax_1040) {
        plan += `   - **Signed IRS Form 1040** for year(s): ${cl.i864_tax_years || "most recent 3 years"}\n`;
      } else {
        plan += `   - **IRS Tax Return Transcript (PREFERRED):** Order at https://www.irs.gov/individuals/get-transcript\n`;
        plan += `     This is the IRS-generated transcript of your tax return, not the return itself.\n`;
        if (cl.i864_tax_years) plan += `   - Tax year(s) requested: ${cl.i864_tax_years}\n`;
      }
      if (cl.w2)
        plan += `   - **W-2 Forms:** For all employment income for year(s): ${cl.i864_tax_years || "as requested"}\n`;
      plan += `\n`;

      plan += `4. Proof of U.S. Status and Domicile:\n`;
      if (cl.proof_citizenship)
        plan += `   - U.S. Birth Certificate, U.S. Passport, or Naturalization Certificate\n`;
      if (cl.domicile)
        plan += `   - Proof of U.S. domicile: Lease, mortgage, utility bills, employment letter\n`;
      if (!cl.proof_citizenship && !cl.domicile) {
        plan += `   - U.S. Birth Certificate, U.S. Passport, or Naturalization Certificate\n`;
        plan += `   - Proof of U.S. domicile: Lease, mortgage, utility bills, employment letter\n`;
      }
      plan += `\n`;

      plan += `**Common mistakes to avoid:**\n`;
      plan += `- Using an outdated I-864 form version\n`;
      plan += `- Submitting tax returns instead of IRS transcripts when transcripts are requested\n`;
      plan += `- Missing signatures or dates\n`;
      plan += `- Not including household member income when needed to meet requirements\n\n`;
    }

    if (
      cl.nadra_family_reg ||
      cl.nadra_birth_cert ||
      cl.nadra_marriage_cert ||
      cl.nikah_nama ||
      cl.nadra_divorce_cert
    ) {
      plan += `### NADRA Civil Documents\n`;
      plan += `**What to submit:** Original certificates issued by Pakistan's National Database and Registration Authority (NADRA).\n`;
      // plan += `**Who provides:** As indicated on your letter (beneficiary or petitioner)\n`;
      plan += `**How to prepare:** Obtain originals from NADRA. Ensure names and dates match other documents.\n`;
      plan += `**Common mistakes to avoid:**\n`;
      plan += `- Submitting photocopies instead of originals when originals are required\n`;
      plan += `- Name spelling discrepancies across documents\n\n`;
    }

    if (cl.english_translation) {
      plan += `### English Translations\n`;
      plan += `**What to submit:** Certified English translation of: ${cl.english_translation_document || "[INFORMATION MISSING - please go back and specify documents that needs to be translated]"}\n`;
      plan += `**Who provides:** Professional translator\n`;
      plan += `**How to prepare:** Translation must include:\n`;
      plan += `- Full translation of all text\n`;
      plan += `- Translator's certification of accuracy and competency\n`;
      plan += `- Translator's signature and contact information\n`;
      plan += `**Common mistakes to avoid:**\n`;
      plan += `- Using uncertified translations\n`;
      plan += `- Partial translations\n\n`;
    }

    if (cl.dna_test) {
      plan += `### DNA Test\n`;
      plan += `**What to submit:** DNA test results from an AABB-accredited laboratory.\n`;
      plan += `**Parties being tested:** ${cl.dna_test_name || "[INFORMATION MISSING - please go back and specify parties]"}\n`;
      plan += `**Who to contact:** Contact ${cb.consularPost || "the embassy"} for the approved laboratory list.\n`;
      plan += `**How to prepare:** Both parties must test at an approved AABB-accredited lab. Results should be sent directly to the embassy.\n`;
      plan += `**Common mistakes to avoid:**\n`;
      plan += `- Using a non-AABB-accredited laboratory\n`;
      plan += `- Incomplete chain of custody documentation\n\n`;
    }

    if (cl.other && cl.other_details) {
      plan += `### Other Requested Items\n`;
      plan += `**Details:** ${cl.other_details}\n`;
      plan += `**How to prepare:** Follow the specific instructions on your 221(g) letter for this item.\n\n`;
    }

    plan += `## EXPECTED TIMING & FOLLOW-UP\n\n`;
    // plan += `%%DIAGRAM_PROCESS%%\n\n`;

    plan += `**After Submission:**\n`;
    plan += `- Confirm courier delivery (keep tracking number)\n`;
    plan += `- Keep copies of all submitted documents\n`;
    plan += `- Monitor CEAC status weekly\n\n`;

    plan += `**Status Monitoring:**\n`;
    plan += `Check https://ceac.state.gov/CEACStatTracker/Status.aspx regularly. Status meanings:\n\n`;
    plan += `| CEAC Status | What It Means |\n`;
    plan += `|---|---|\n`;
    plan += `| **Refused** | Documents under review or administrative processing ongoing |\n`;
    plan += `| **Administrative Processing** | Security checks or additional review in progress |\n`;
    plan += `| **Issued** | Visa approved and printing process started |\n`;
    plan += `| **Ready** | Passport ready for pickup or delivery |\n\n`;

    plan += `**Important Notes on Timing:**\n`;
    plan += `- Document review typically takes several weeks, but timing varies widely\n`;
    plan += `- Administrative processing duration cannot be predicted and may take additional time\n`;
    plan += `- Embassies cannot expedite administrative processing\n`;
    plan += `- Per U.S. Department of State guidance, processing times vary by individual case circumstances\n\n`;

    plan += `**If No Update After 4-6 Weeks:**\n`;
    plan += `- Verify documents were received via courier tracking\n`;
    plan += `- Check CEAC status remains current\n`;
    plan += `- Consider polite inquiry per embassy's contact procedures\n`;
    // plan += `- Do NOT repeatedly contact the embassy as this does not expedite processing\n\n`;

    plan += `## FINAL REMINDERS\n\n`;
    plan += `✓ Follow your embassy's 221(g) letter instructions above all else\n`;
    plan += `✓ Submit ONLY what was requested - do not add unrequested documents\n`;
    plan += `✓ Keep copies of everything you submit\n`;
    plan += `✓ Use the designated courier service specified by your embassy\n`;
    plan += `✓ Be patient - processing times vary and cannot be guaranteed\n`;
    plan += `✓ For complex cases, consult an immigration attorney\n\n`;

    // plan += `## IMPORTANT DISCLAIMER\n\n`;
    // plan += `This action plan is based on the information you provided and is for general guidance only. It is NOT legal advice. Always follow your embassy's 221(g) letter instructions if anything differs from this plan. For complex cases, consult an immigration attorney. Processing times vary and we cannot guarantee visa issuance or specific timelines.\n\n`;

    return plan;
  };

  const generatePacketChecklist = () => {
    const cl = selected221gItems;

    let checklist = `# PACKET ASSEMBLY CHECKLIST\n\n`;
    checklist += `Assemble your documents in this order:\n\n`;

    // checklist += `* Cover Letter (see Cover Letter tab)\n`;
    checklist += `* Copy of 221(g) Letter (recommended)\n`;

    // Beneficiary documents
    checklist += `\n**BENEFICIARY DOCUMENTS**\n\n`;
    if (cl.passport) {
      checklist += `* Passport (original)\n`;
    }
    if (cl.medical_examination) {
      checklist += `* Medical Examination Results (sealed envelope)\n`;
    }
    if (cl.nadra_birth_cert && cl.nadra_birth_cert_petitioner) {
      checklist += `* NADRA Birth Certificate (petitioner) (original)\n`;
    }
    if (cl.nadra_birth_cert && !cl.nadra_birth_cert_petitioner) {
      checklist += `* NADRA Birth Certificate (beneficiary) (original)\n`;
    }
    if (cl.police_certificate) {
      checklist += `* Police Certificate - ${cl.police_certificate_country || "[INFORMATION MISSING - please go back and specify country]"} (original)\n`;
    }

    // Petitioner/Sponsor documents
    if (cl.i864_affidavit || cl.us_divorce_decree || cl.nadra_birth_cert_petitioner) {
      checklist += `\n**PETITIONER/SPONSOR DOCUMENTS**\n\n`;

      if (cl.i864_affidavit || cl.i864_petitioner) {
        checklist += `* I-864 Affidavit of Support (signed, dated)\n`;
        checklist += `* Proof of U.S. Status (citizenship/LPR)\n`;
        checklist += `* Tax and Financial Evidence\n`;
      }

      if (cl.us_divorce_decree) {
        checklist += `* U.S. Divorce Decree (original or certified copy)\n`;
      }

      if (cl.nadra_birth_cert_petitioner) {
        checklist += `* NADRA Birth Certificate (petitioner) (original)\n`;
      }
    }

    // Joint Sponsor documents
    if (cl.i864_joint_sponsor) {
      checklist += `\n**JOINT SPONSOR DOCUMENTS**\n\n`;
      checklist += `* I-864 Affidavit of Support (signed, dated)\n`;
      checklist += `* Tax and Financial Evidence\n`;
      checklist += `* Proof of U.S. Status and Domicile\n`;
    }

    // Civil documents
    const civilDocs: string[] = [];
    if (cl.nadra_family_reg)
      civilDocs.push(
        `NADRA Family Registration Certificate${cl.nadra_family_reg_name ? ` - ${cl.nadra_family_reg_name}` : " [INFORMATION MISSING - please go back and specify person]"}`
      );
    if (cl.nadra_marriage_cert) civilDocs.push("NADRA Marriage Certificate");
    if (cl.nikah_nama) {
      civilDocs.push("Original Nikah Nama");
      civilDocs.push("Computerized Marriage Registration Certificate (MRC)");
      civilDocs.push("Beneficiary's CNIC (showing husband's name)");
    }
    if (cl.nadra_divorce_cert && cl.nadra_divorce_cert_petitioner) {
      civilDocs.push("NADRA Divorce Certificate (petitioner)");
    }
    if (cl.nadra_divorce_cert && !cl.nadra_divorce_cert_petitioner) {
      civilDocs.push("NADRA Divorce Certificate (beneficiary)");
    }
    if (cl.death_certificate)
      civilDocs.push(
        `Death Certificate (${cl.death_certificate_name || "[INFORMATION MISSING - please go back and specify person]"})`
      );

    if (civilDocs.length > 0) {
      checklist += `\n**CIVIL DOCUMENTS**\n\n`;
      civilDocs.forEach((doc: string) => {
        checklist += `* ${doc} (original)\n`;
      });
    }

    // Translations
    if (cl.english_translation) {
      checklist += `\n**TRANSLATIONS**\n\n`;
      checklist += `* Certified English Translation of: ${cl.english_translation_document || "[INFORMATION MISSING - please go back and specify documents that needs to be translated]"}\n`;
    }

    // DNA
    if (cl.dna_test) {
      checklist += `\n**DNA TEST**\n\n`;
      checklist += `* DNA Test Results (${cl.dna_test_name || "[INFORMATION MISSING - please go back and specify parties]"})\n`;
    }

    // Custom items
    if (cl.other && cl.other_details) {
      checklist += `\n**OTHER REQUESTED ITEMS**\n\n`;
      checklist += `* ${cl.other_details} (original)\n`;
    }

    checklist += `\n\n## BEFORE YOU SUBMIT - FINAL CHECKS\n\n`;
    // checklist += `☐ Cover letter is signed and dated\n`;
    checklist += `- All documents are in the correct order\n`;
    checklist += `- Originals are included where required (not photocopies)\n`;
    checklist += `- All signatures are in blue ink where required\n`;
    checklist += `- All forms are dated within 6 months\n`;
    checklist += `- Translations are certified and complete\n`;
    checklist += `- Names and dates are consistent across all documents\n`;
    checklist += `- You have kept photocopies of everything\n`;
    checklist += `- Courier tracking number is recorded\n`;
    checklist += `- You know how to check CEAC status\n\n`;

    checklist += `**REMEMBER:** Follow your embassy's 221(g) letter instructions if anything differs from this checklist.\n`;

    return checklist;
  };

  // const generateCoverLetter = () => {
  //   const cb = formData;
  //   const cl = selected221gItems;

  //   const today = new Date().toLocaleDateString("en-US", {
  //     year: "numeric",
  //     month: "long",
  //     day: "numeric",
  //   });

  //   const visaUnitType =
  //     cb.visaType?.toLowerCase() === "nonimmigrant" ? "Nonimmigrant" : "Immigrant";
  //   const visaCategoryFull =
  //     VISA_CATEGORIES.find((c) => c.value === cb.visaCategory)?.label || cb.visaCategory;

  //   let letter = `${today}\n\n`;
  //   letter += `${cb.consularPost}\n`;
  //   letter += `${visaUnitType} Visa Unit\n\n`;
  //   letter += `**Subject: Response to INA 221(g) Refusal`;
  //   if (cb.caseNumber) letter += ` – Case Number: ${cb.caseNumber}`;
  //   if (cb.beneficiaryName) letter += ` – ${cb.beneficiaryName}`;
  //   letter += `**\n\n`;

  //   letter += `Dear Consular Officer,\n\n`;

  //   letter += `I am writing in response to the Section 221(g) refusal issued following my ${visaUnitType.toLowerCase()} visa interview on ${formatDate(cb.interviewDate)}. `;
  //   letter += `I am submitting the requested documents as instructed.\n\n`;

  //   letter += `**Applicant Information:**\n`;
  //   if (cb.beneficiaryName) letter += `- Full Name: ${cb.beneficiaryName}\n`;
  //   if (cb.passportNumber) letter += `- Passport Number: ${cb.passportNumber}\n`;
  //   letter += `- Interview Date: ${formatDate(cb.interviewDate)}\n`;
  //   if (cb.caseNumber) letter += `- Case Number: ${cb.caseNumber}\n`;
  //   letter += `- Visa Category: ${visaCategoryFull}\n`;
  //   if (cb.ceacStatus) letter += `- Current CEAC Status: ${cb.ceacStatus}\n`;
  //   letter += `\n`;

  //   if (smartModeEnabled && cl.i864_affidavit && cl.i864_sponsor_structure) {
  //     letter += `**Financial Sponsorship Structure:**\n`;
  //     letter += `- Structure: ${cl.i864_sponsor_structure.replace(/-/g, " ")}\n`;
  //     if (cl.i864_petitioner_name) {
  //       letter += `- Petitioner: ${cl.i864_petitioner_name}\n`;
  //     }
  //     if (cl.i864_joint_sponsor_name) {
  //       letter += `- Joint Sponsor: ${cl.i864_joint_sponsor_name}\n`;
  //     }
  //     if (cl.i864_household_member_name) {
  //       letter += `- Household Member: ${cl.i864_household_member_name}\n`;
  //     }
  //     if (cl.i864_tax_years) {
  //       letter += `- Tax Years: ${cl.i864_tax_years}\n`;
  //     }
  //     letter += `\n`;
  //   }

  //   letter += `**Enclosed Documents:**\n\n`;

  //   // Build document list
  //   const docList = [];
  //   if (cl.passport) docList.push("Passport (original)");
  //   if (cl.medical_examination) docList.push("Medical examination results (sealed)");

  //   if (cl.i864_affidavit) {
  //     if (cl.i864_affidavit) {
  //       docList.push("I-864 Affidavit of Support from petitioner");
  //       docList.push("Tax and financial evidence for petitioner");
  //       if (cl.i864a) {
  //         docList.push("I-864A Contract with household member");
  //       }
  //     }
  //     if (cl.i864_joint_sponsor) {
  //       docList.push("I-864 Affidavit of Support from joint sponsor");
  //       docList.push("Tax and financial evidence for joint sponsor");
  //       if (cl.i864a) {
  //         docList.push("I-864A Contract with joint sponsor household member");
  //       }
  //     }
  //     if (!cl.i864_petitioner && !cl.i864_joint_sponsor) {
  //       docList.push("I-864 Affidavit of Support package");
  //     }
  //   }

  //   if (cl.nadra_family_reg)
  //     docList.push(
  //       `NADRA Family Registration Certificate (original)${cl.nadra_family_reg_name ? ` – ${cl.nadra_family_reg_name}` : " [INFORMATION MISSING - please go back and specify person]"}`
  //     );
  //   if (cl.nadra_birth_cert && cl.nadra_birth_cert_petitioner) {
  //     docList.push(`NADRA Birth Certificate (petitioner) (original)`);
  //   }
  //   if (cl.nadra_birth_cert && !cl.nadra_birth_cert_petitioner) {
  //     docList.push(`NADRA Birth Certificate (beneficiary) (original)`);
  //   }
  //   if (cl.nadra_marriage_cert) docList.push("NADRA Marriage Certificate (original)");
  //   if (cl.nikah_nama) {
  //     docList.push("Original Nikah Nama");
  //     docList.push("Computerized Marriage Registration Certificate (MRC) (original)");
  //     docList.push("Beneficiary's CNIC showing husband's name (copy)");
  //   }
  //   if (cl.nadra_divorce_cert && cl.nadra_divorce_cert_petitioner)
  //     docList.push(`NADRA Divorce Certificate (petitioner) (original)`);
  //   if (cl.nadra_divorce_cert && !cl.nadra_divorce_cert_petitioner)
  //     docList.push(`NADRA Divorce Certificate (beneficiary) (original) `);
  //   if (cl.us_divorce_decree) docList.push("U.S. Divorce Decree (original or certified copy)");
  //   if (cl.death_certificate)
  //     docList.push(
  //       `Death Certificate (original)${cl.death_certificate_name ? ` – ${cl.death_certificate_name}` : " [INFORMATION MISSING - please go back and specify person]"}`
  //     );
  //   if (cl.police_certificate)
  //     docList.push(
  //       `Police Certificate from ${cl.police_certificate_country || "[INFORMATION MISSING - please go back and specify country]"} (original)`
  //     );
  //   if (cl.english_translation)
  //     docList.push(
  //       `Certified English translation of ${cl.english_translation_document || "[INFORMATION MISSING - please go back and specify documents that needs to be translated]"}`
  //     );
  //   if (cl.dna_test)
  //     docList.push(
  //       `DNA test results for ${cl.dna_test_name || "[INFORMATION MISSING - please go back and specify parties]"}`
  //     );

  //   if (cl.other && cl.other_details) {
  //     docList.push(cl.other_details);
  //   }

  //   // Format as table
  //   letter += `| # | Document |\n`;
  //   letter += `|---|----------|\n`;
  //   docList.forEach((doc, index) => {
  //     letter += `| ${index + 1} | ${doc} |\n`;
  //   });

  //   letter += `\n`;
  //   letter += `All documents are submitted in accordance with the instructions provided in the 221(g) letter. `;
  //   letter += `I have included originals where required and have retained photocopies for my records.\n\n`;

  //   letter += `I respectfully request that you review these documents at your earliest convenience. `;
  //   letter += `Please do not hesitate to contact me if additional information is needed.\n\n`;

  //   letter += `Thank you for your time and consideration.\n\n`;
  //   letter += `Sincerely,\n\n`;
  //   letter += `${cb.beneficiaryName || "[Your Full Name]"}\n`;
  //   if (cb.passportNumber) letter += `Passport: ${cb.passportNumber}\n`;
  //   letter += `[Your Email Address]\n`;
  //   letter += `[Your Phone Number]\n`;

  //   return letter;
  // };

  // ──────────────────────────────────────────────
  // Progress Indicator
  // ──────────────────────────────────────────────

  // One-line stepper for the standalone ToolLayout card.
  const CompactStepper = () => (
    <div className="flex items-center justify-between gap-4">
      <ol className="flex min-w-0 items-center gap-2 sm:gap-3">
        {STEPS.map((step, idx) => {
          const done = currentStep > step.id;
          const active = currentStep === step.id;
          return (
            <li key={step.id} className="flex shrink-0 items-center gap-2 sm:gap-3">
              <span className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : done
                        ? "bg-primary/15 text-primary"
                        : "bg-surface-sunken text-subtle"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : step.id}
                </span>
                <span
                  className={`text-sm ${active ? "font-semibold text-strong" : "hidden text-subtle lg:inline"}`}
                >
                  {step.label}
                </span>
              </span>
              {idx < STEPS.length - 1 && <span className="h-px w-5 bg-line sm:w-8" />}
            </li>
          );
        })}
      </ol>
      <span className="shrink-0 text-xs text-subtle">
        Step {currentStep} of {STEPS.length}
      </span>
    </div>
  );

  const ProgressIndicator = () => (
    <div className="mx-auto mb-8 flex max-w-2xl items-center justify-between px-1 sm:px-2">
      {STEPS.map((step, idx) => (
        <div key={step.id} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300 sm:h-10 sm:w-10 sm:text-sm ${
                currentStep === step.id
                  ? "bg-primary ring-primary/20 scale-110 text-primary-foreground shadow-md ring-4"
                  : currentStep > step.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {currentStep > step.id ? (
                <svg
                  className="h-4 w-4 sm:h-5 sm:w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                step.id
              )}
            </div>
            <span
              className={`mt-1.5 max-w-[64px] text-center text-[10px] leading-tight font-medium sm:max-w-[80px] md:text-xs ${
                currentStep === step.id ? "text-primary font-bold" : "text-muted-foreground"
              }`}
            >
              {step.label}
            </span>
          </div>
          {idx < STEPS.length - 1 && (
            <div
              className={`mx-1 mb-5 h-0.5 flex-1 rounded transition-colors duration-300 sm:mx-2 ${
                currentStep > step.id ? "bg-primary/50" : "bg-border"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );

  // Embassy combobox helpers (defined here so they can be used inline in render)
  const handleEmbassyInputChange = (val: string) => {
    setEmbassySearchText(val);
    handleField("consularPost", val);
    setShowEmbassySuggestions(true);
  };

  const handleEmbassySelect = (val: string) => {
    setEmbassySearchText(val);
    handleField("consularPost", val);
    setShowEmbassySuggestions(false);
  };

  // ──────────────────────────────────────────────
  // Step 3 – Review & Generate
  // ──────────────────────────────────────────────
  const StepReviewGenerate = () => {
    const selectedCount = Object.entries(selected221gItems).filter(
      ([key, value]) =>
        typeof value === "boolean" &&
        value &&
        ![
          "admin_processing",
          "i864_courier",
          "i864_online",
          "nadra_birth_cert_petitioner",
          "nadra_birth_cert_beneficiary",
          "nadra_divorce_cert_petitioner",
          "nadra_divorce_cert_beneficiary",
        ].includes(key)
    ).length;

    const getProvider = (key: string) => {
      const cl = selected221gItems;
      if (key === "i864a") return "Household Member";
      if (key === "i864_joint_sponsor") return "Joint Sponsor";
      if (
        [
          "i864_affidavit",
          "i864_petitioner",
          "tax_1040",
          "w2",
          "irs_transcript",
          "proof_citizenship",
          "domicile",
          "i864w",
          "i134",
        ].includes(key)
      ) {
        return "Petitioner";
      }

      if (key === "nadra_birth_cert") {
        if (cl.nadra_birth_cert_petitioner && cl.nadra_birth_cert_beneficiary)
          return "Petitioner & Beneficiary";
        if (cl.nadra_birth_cert_petitioner) return "Petitioner";
        return "Beneficiary";
      }

      if (key === "nadra_divorce_cert") {
        if (cl.nadra_divorce_cert_petitioner && cl.nadra_divorce_cert_beneficiary)
          return "Petitioner & Beneficiary";
        if (cl.nadra_divorce_cert_petitioner) return "Petitioner";
        return "Beneficiary";
      }

      return "Beneficiary";
    };

    const getProviderBadge = (provider: string) => {
      switch (provider) {
        case "Beneficiary":
          return (
            <span className="inline-flex items-center rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-100 dark:bg-indigo-950/40 px-2 py-0.5 text-xs font-medium text-indigo-800 dark:text-indigo-300">
              Beneficiary
            </span>
          );
        case "Petitioner":
          return (
            <span className="inline-flex items-center rounded border border-success/20 bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
              Petitioner
            </span>
          );
        case "Petitioner & Beneficiary":
          return (
            <div className="flex flex-col items-start gap-1">
              <span className="inline-flex items-center rounded border border-success/20 bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                Petitioner
              </span>
              <span className="inline-flex items-center rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-100 dark:bg-indigo-950/40 px-2 py-0.5 text-xs font-medium text-indigo-800 dark:text-indigo-300">
                Beneficiary
              </span>
            </div>
          );
        case "Household Member":
          return (
            <span className="inline-flex items-center rounded border border-purple-200 dark:border-purple-800 bg-purple-100 dark:bg-purple-950/40 px-2 py-0.5 text-xs font-medium text-purple-800 dark:text-purple-300">
              Household Member
            </span>
          );
        case "Joint Sponsor":
          return (
            <span className="inline-flex items-center rounded border border-warning/25 bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
              Joint Sponsor
            </span>
          );
        default:
          return <span>{provider}</span>;
      }
    };

    return (
      <div className="space-y-6">
        <div className="border-b pb-4 text-center">
          <div className="mb-2 inline-block rounded-full bg-teal-100 dark:bg-brand-soft p-1 px-3 text-xs font-bold tracking-wide text-brand-text uppercase">
            Almost there!
          </div>
          <h2 className="text-foreground text-2xl font-bold">Review & Generate</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Review your case details and generate your personalised action plan.
          </p>
        </div>

        <div className="space-y-8">
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold">
              <span className="bg-primary/10 text-primary flex h-6 w-6 items-center justify-center rounded-full text-xs">
                A
              </span>
              Case Basics
            </h3>
            <div className="bg-muted/30 overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b last:border-0">
                    <th className="bg-muted/50 w-40 p-3 text-left font-medium">Visa Category</th>
                    <td className="p-3">
                      {formData.visaCategory === "other"
                        ? formData.visaTypeOther
                        : formData.visaCategory}
                    </td>
                  </tr>
                  <tr className="border-b last:border-0">
                    <th className="bg-muted/50 p-3 text-left font-medium">Interview Date</th>
                    <td className="p-3">{formatDate(formData.interviewDate)}</td>
                  </tr>
                  <tr className="border-b last:border-0">
                    <th className="bg-muted/50 p-3 text-left font-medium">Consular Post</th>
                    <td className="p-3">{formData.consularPost}</td>
                  </tr>
                  {formData.caseNumber && (
                    <tr className="border-b last:border-0">
                      <th className="bg-muted/50 p-3 text-left font-medium">Case Number</th>
                      <td className="p-3 font-mono">{formData.caseNumber}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold">
              <span className="bg-primary/10 text-primary flex h-6 w-6 items-center justify-center rounded-full text-xs">
                B
              </span>
              Requested Documents ({selectedCount})
            </h3>
            {selectedCount === 0 ? (
              <div className="text-muted-foreground rounded-lg border-2 border-dashed p-6 text-center">
                No documents selected. Go back to choose items from your letter.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-muted/20 border-border flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
                  <span className="flex items-center gap-1 font-semibold text-default">
                    <Info className="h-4 w-4 text-subtle" /> Legend:
                  </span>
                  <span className="inline-flex items-center rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-100 dark:bg-indigo-950/40 px-2 py-0.5 text-xs font-medium text-indigo-800 dark:text-indigo-300">
                    Beneficiary
                  </span>
                  <span className="inline-flex items-center rounded border border-success/20 bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                    Petitioner
                  </span>
                  <span className="inline-flex items-center rounded border border-warning/25 bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
                    Joint Sponsor
                  </span>
                  <span className="inline-flex items-center rounded border border-purple-200 dark:border-purple-800 bg-purple-100 dark:bg-purple-950/40 px-2 py-0.5 text-xs font-medium text-purple-800 dark:text-purple-300">
                    Household Member
                  </span>
                </div>
                <div className="bg-muted/30 overflow-hidden rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b">
                      <tr>
                        <th className="p-3 text-left font-semibold">Document</th>
                        <th className="p-3 text-left font-semibold">Who Provides</th>
                        <th className="p-3 text-left font-semibold">Method</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {Object.entries(selected221gItems)
                        .filter(
                          ([key, v]) =>
                            typeof v === "boolean" &&
                            v &&
                            ![
                              "admin_processing",
                              "i864_courier",
                              "i864_online",
                              "nadra_birth_cert_petitioner",
                              "nadra_birth_cert_beneficiary",
                              "nadra_divorce_cert_petitioner",
                              "nadra_divorce_cert_beneficiary",
                            ].includes(key)
                        )
                        .map(([key]) => (
                          <tr key={key}>
                            <td className="p-3 capitalize">{key.replace(/_/g, " ")}</td>
                            <td className="p-3">{getProviderBadge(getProvider(key))}</td>
                            <td className="p-3 opacity-70">{getMethod(key)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {smartModeEnabled && smartClassification && smartClassification.length > 0 && (
            <section className="space-y-4">
              <h3 className="mb-1 flex items-center gap-2 text-lg font-semibold">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success-soft text-xs text-success">
                  S
                </span>
                Smart Insights
              </h3>
              {smartClassification.map((classification, cIdx) => (
                <div
                  key={cIdx}
                  className="rounded-lg border border-success/20 bg-success-soft/60 p-4"
                >
                  <p className="text-sm text-success">
                    <span className="font-semibold">Scenario:</span> {classification.description}
                  </p>

                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-success">
                    {classification.nextSteps.map((step: string, idx: number) => (
                      <li key={`${idx}-${step}`}>{step}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
        </div>

        <div className="flex gap-3 border-t pt-6 font-semibold">
          <Button variant="outline" onClick={goBack}>
            Back to Checklist
          </Button>
          <Button
            onClick={handleGenerate}
            className="ml-auto bg-primary shadow-lg shadow-teal-900/10 hover:bg-brand-hover"
            disabled={selectedCount === 0 && !selected221gItems.admin_processing}
          >
            Generate Action Plan & Documents
          </Button>
        </div>
      </div>
    );
  };

  // ──────────────────────────────────────────────
  // Step 4 – Export Packet
  // ──────────────────────────────────────────────
  const StepExportPacket = () => {
    if (!outputs) return null;

    const copyToClipboard = (text: string) => {
      navigator.clipboard.writeText(text);
      showToast("Copied to clipboard!", "success");
    };

    const generateHtmlContent = (text: string, title: string) => {
      const esc = escapeHtml;
      let htmlBody = "";
      let isTableOpen = false;

      text.split("\n").forEach((line) => {
        if (line.startsWith("# ")) {
          htmlBody += `<h1 style="font-size:24pt; font-weight:bold; margin-top:20pt; margin-bottom:12pt; border-bottom:1px solid #ddd; padding-bottom:5pt;">${esc(line.substring(2))}</h1>`;
          return;
        }
        if (line.startsWith("## ")) {
          htmlBody += `<div class="page-break-sentinel"></div>`;
          htmlBody += `<h2 style="font-size:18pt; font-weight:bold; margin-top:16pt; margin-bottom:10pt; color:#0d7377;">${esc(line.substring(3))}</h2>`;
          return;
        }
        if (line.startsWith("### ")) {
          htmlBody += `<h3 style="font-size:14pt; font-weight:bold; margin-top:12pt; margin-bottom:8pt;">${esc(line.substring(4))}</h3>`;
          return;
        }

        if (line.match(/^\*\*(.*?)\*\*$/)) {
          htmlBody += `<p style="font-weight:bold; margin-top:8pt; margin-bottom:8pt; color:#111;">${esc(line.replace(/\*\*/g, ""))}</p>`;
          return;
        }

        // if (line === "%%DIAGRAM_PROCESS%%") {
        //   htmlBody += `
        //     <div style="margin: 20pt 0; padding: 15pt; background:#f8fafc; border: 1px solid #e2e8f0; border-radius: 8pt; text-align: center;">
        //       <h4 style="margin-top: 0; margin-bottom: 15pt; color: #1e293b; font-size: 12pt;">Visa Processing Timeline</h4>
        //       <table style="width:100%; text-align:center; border:none; table-layout: fixed;">
        //         <tr>
        //           <td style="border:none; vertical-align:top;">
        //             <div style="background:#ccfbf1; color:#0f766e; border: 2px solid #14b8a6; width:36px; height:36px; border-radius:18px; line-height:36px; font-weight:bold; margin:0 auto 8px auto;">1</div>
        //             <strong style="font-size:10pt; color: #1e293b;">Submit<br>Documents</strong>
        //             <div style="font-size:8pt; color:#64748b; margin-top:4px;">Via Courier</div>
        //           </td>
        //           <td style="border:none; width:4%; vertical-align:top; padding-top:15px; color:#cbd5e1;">&#10142;</td>
        //           <td style="border:none; vertical-align:top;">
        //             <div style="background:#fef3c7; color:#b45309; border: 2px solid #f59e0b; width:36px; height:36px; border-radius:18px; line-height:36px; font-weight:bold; margin:0 auto 8px auto;">2</div>
        //             <strong style="font-size:10pt; color: #1e293b;">Under<br>Review</strong>
        //             <div style="font-size:8pt; color:#64748b; margin-top:4px;">Refused / AP</div>
        //           </td>
        //           <td style="border:none; width:4%; vertical-align:top; padding-top:15px; color:#cbd5e1;">&#10142;</td>
        //           <td style="border:none; vertical-align:top;">
        //             <div style="background:#d1fae5; color:#047857; border: 2px solid #10b981; width:36px; height:36px; border-radius:18px; line-height:36px; font-weight:bold; margin:0 auto 8px auto;">3</div>
        //             <strong style="font-size:10pt; color: #1e293b;">Visa<br>Approved</strong>
        //             <div style="font-size:8pt; color:#64748b; margin-top:4px;">CEAC: Issued</div>
        //           </td>
        //           <td style="border:none; width:4%; vertical-align:top; padding-top:15px; color:#cbd5e1;">&#10142;</td>
        //           <td style="border:none; vertical-align:top;">
        //             <div style="background:#dbeafe; color:#1d4ed8; border: 2px solid #3b82f6; width:36px; height:36px; border-radius:18px; line-height:36px; font-weight:bold; margin:0 auto 8px auto;">4</div>
        //             <strong style="font-size:10pt; color: #1e293b;">Passport<br>Returned</strong>
        //             <div style="font-size:8pt; color:#64748b; margin-top:4px;">Pickup/Delivery</div>
        //           </td>
        //         </tr>
        //       </table>
        //     </div>
        //   `;
        //   return;
        // }

        if (line.match(/^\|.+\|$/) && !line.match(/^\|[-\s|]+\|$/)) {
          const cells = line.split("|").filter((c) => c.trim() !== "");
          const isHeader = !isTableOpen;

          if (isHeader) {
            isTableOpen = true;
            htmlBody += `<table style="width:100%; text-align:left; border-collapse:collapse; margin:15pt 0; border: 1px solid #ddd;">`;
            htmlBody += `<thead style="background:#f9fafb; color:#374151;"><tr>`;
            cells.forEach((c) => {
              const cell = esc(c.trim()).replace(
                /\*\*(.*?)\*\*/g,
                (_, m) => `<strong>${esc(m)}</strong>`
              );
              htmlBody += `<th style="padding:8pt; border:1px solid #ddd; font-weight:bold;">${cell}</th>`;
            });
            htmlBody += `</tr></thead><tbody>`;
            return;
          } else {
            htmlBody += `<tr>`;
            cells.forEach((c) => {
              const cell = esc(c.trim()).replace(
                /\*\*(.*?)\*\*/g,
                (_, m) => `<strong>${esc(m)}</strong>`
              );
              htmlBody += `<td style="padding:8pt; border:1px solid #ddd; color:#4b5563;">${cell}</td>`;
            });
            htmlBody += `</tr>`;
            return;
          }
        }
        if (line.match(/^\|[-\s|]+\|$/)) return;

        if (isTableOpen) {
          htmlBody += `</tbody></table>`;
          isTableOpen = false;
        }

        if (line.startsWith("☐ ")) {
          htmlBody += `<p style="margin-bottom:8pt; margin-top:4pt;">
                    <span style="font-size:16pt; margin-right:8pt; font-family:serif;">&#9744;</span>
                    ${esc(line.substring(2))}
                </p>`;
          return;
        }

        if (line.startsWith("* ") || line.startsWith("- ")) {
          const txt = line.substring(2).trim();
          htmlBody += `<li style="margin-left:20pt; margin-bottom:6pt;">${esc(txt)}</li>`;
          return;
        }
        if (line.match(/^\d+\.\s/)) {
          htmlBody += `<li style="margin-left:20pt; margin-bottom:6pt;">${esc(line.replace(/^\d+\.\s/, ""))}</li>`;
          return;
        }

        if (line.trim() === "") {
          htmlBody += `<div style="height:10pt;"></div>`;
          return;
        }

        const parts = line.split(/(\*\*.*?\*\*)/g);
        let pContent = "";
        parts.forEach((p) => {
          if (p.startsWith("**") && p.endsWith("**")) {
            pContent += `<strong>${esc(p.replace(/\*\*/g, ""))}</strong>`;
          } else {
            pContent += esc(p);
          }
        });
        htmlBody += `<p style="margin-bottom:8pt;">${pContent}</p>`;
      });

      if (isTableOpen) htmlBody += `</tbody></table>`;

      return `
            <html>
                <head>
                    <meta charset="utf-8">
                    <title>${esc(title)}</title>
                    <base href="${typeof window !== "undefined" ? window.location.origin : ""}/">
                    <style>
                        @page {
                          size: Letter;
                          margin: 0;
                        }
                        body {
                            font-family: "Segoe UI", Tahoma, sans-serif;
                            line-height: 1.5;
                            color: #333;
                            margin: 0;
                          padding: 0;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                        .page-content {
                          padding: 0.528in 0.9in 0.82in 0.9in;
                          -webkit-box-decoration-break: clone;
                          box-decoration-break: clone;
                        }
                        .page-break-sentinel {
                            display: block;
                            height: 380pt;
                            margin-bottom: -380pt;
                            break-inside: avoid;
                            visibility: hidden;
                            pointer-events: none;
                        }
                        h1, h2, h3 {
                            color: #000;
                            page-break-after: avoid;
                            break-after: avoid;
                            page-break-inside: avoid;
                            break-inside: avoid;
                        }
                        li {
                            margin-bottom: 0.1in;
                            page-break-inside: avoid;
                            break-inside: avoid;
                        }
                        table {
                            border-collapse: collapse;
                            width: 100%;
                            border: 1pt solid #ccc;
                            page-break-inside: auto;
                        }
                        tr {
                            page-break-inside: avoid;
                            break-inside: avoid;
                        }
                        th, td { border: 1pt solid #ccc; padding: 8pt; text-align: left; }
                        .watermark {
                            position: fixed;
                            top: 50%;
                            left: 50%;
                            transform: translate(-50%, -50%) rotate(-30deg);
                            font-size: 80pt;
                            font-weight: bold;
                            color: rgba(13, 148, 136, 0.05);
                            z-index: -1000;
                            pointer-events: none;
                            user-select: none;
                        }
                        header {
                          background: linear-gradient(100deg, #021f23 0%, #043338 34%, #06494d 68%, #0a5e5d 100%);
                          padding: 0.14in 0.9in;
                          margin: 0;
                          width: 100%;
                          box-sizing: border-box;
                          display: flex;
                          align-items: center;
                          justify-content: space-between;
                          border-bottom: 1pt solid rgba(255,255,255,0.22);
                          box-shadow: inset 0 1pt 0 rgba(255,255,255,0.28), inset 0 -10pt 16pt rgba(0,0,0,0.08);
                          page-break-after: avoid;
                          break-after: avoid;
                          -webkit-print-color-adjust: exact !important;
                          print-color-adjust: exact !important;
                        }
                        .header-logo {
                          height: 43pt !important;
                          width: auto !important;
                          max-height: none !important;
                          display: block;
                          filter: brightness(0) invert(1);
                        }
                        .header-meta {
                          display: flex;
                          flex-direction: column;
                          align-items: flex-end;
                          gap: 2pt;
                          line-height: 1;
                        }
                        .header-credit {
                          font-size: 7.5pt;
                          color: rgba(255,255,255,0.62);
                          letter-spacing: 0.16em;
                          text-transform: uppercase;
                          font-weight: 600;
                        }
                        .header-credit .accent {
                          color: rgba(255,255,255,0.9);
                          font-weight: 800;
                          letter-spacing: 0.11em;
                          text-shadow: none;
                        }
                        .header-site {
                          font-size: 7.5pt;
                          color: rgba(255,255,255,0.62);
                          letter-spacing: 0.1em;
                          text-transform: lowercase;
                          text-shadow: none;
                        }
                        footer {
                          position: fixed;
                          bottom: 0;
                          left: 0;
                          right: 0;
                          height: 0.95in;
                          display: flex;
                          align-items: center;
                          justify-content: space-between;
                          padding: 0 0.9in;
                          box-sizing: border-box;
                        }
                        .footer-logo-wrap {
                          display: flex;
                          align-items: center;
                          gap: 7pt;
                          opacity: 0.58;
                          filter: saturate(0.35) contrast(1.2) brightness(0.56);
                        }
                        .footer-logo {
                          height: 28pt;
                          width: auto;
                        }
                        .footer-page {
                          font-family: "Segoe UI", Tahoma, sans-serif;
                          font-size: 12pt;
                          font-weight: 600;
                          letter-spacing: 0.01em;
                          color: #475569;
                          opacity: 0.68;
                          display: flex;
                          align-items: center;
                          gap: 0;
                        }
                        .footer-page .dash {
                          display: inline-block;
                          width: 18pt;
                          height: 1.2pt;
                          background: #9ca3af;
                          border-radius: 1pt;
                        }
                        #print-page-overlays {
                          display: none;
                        }
                        .print-page-block {
                          position: relative;
                          height: 11in;
                        }
                        .print-page-footer {
                          position: absolute;
                          left: 0;
                          right: 0;
                          bottom: 0;
                          height: 0.95in;
                          display: flex;
                          align-items: center;
                          justify-content: space-between;
                          padding: 0 0.9in;
                          box-sizing: border-box;
                        }
                        @media print {
                            body { padding: 0; }
                            .watermark { display: block; }
                            footer { display: flex; }
                            body.overlay-ready footer { display: none !important; }
                            body.overlay-ready #print-page-overlays {
                              display: block;
                              position: absolute;
                              top: 0;
                              left: 0;
                              width: 100%;
                              pointer-events: none;
                            }
                        }
                    </style>
                </head>
                <body>
                    <div class="watermark">RAHVANA</div>
                    <header>
                      <img class="header-logo" src="/assets/images/RahvanaLogo.png" alt="Rahvana">
                      <div class="header-meta">
                        <span class="header-credit">221G <span class="accent">Action Plan</span></span>
                        <span class="header-site">rahvana.com</span>
                      </div>
                    </header>
                    <footer>
                        <div class="footer-logo-wrap"><img class="footer-logo" src="/assets/images/RahvanaLogo.png" alt="Rahvana"></div>
                      <span class="footer-page">0</span>
                    </footer>
                    <div id="print-page-overlays"></div>
                    <div class="page-content">
                        ${htmlBody}
                    </div>
                </body>
            </html>
        `;
    };

    const handleDownloadPDF = (text: string, title: string) => {
      let processText = text;
      if (title === "Action Plan") {
        processText += `\n\n**DISCLAIMER:** This action plan is based on your inputs and general guidance. It is not legal advice.\n`;
      }
      const content = generateHtmlContent(processText, title);
      const win = window.open("", "_blank");
      if (win) {
        win.document.open();
        win.document.write(content);
        win.document.title = title;
        win.document.write(
          `<script>
            window.onload = function() {
              try {
                var overlayRoot = document.getElementById("print-page-overlays");
                if (overlayRoot) {
                  var pageHeightPx = 11 * 96;
                  var contentEl = document.querySelector(".page-content");
                  var headerEl = document.querySelector("header");
                  var footerEl = document.querySelector("footer");
                  var bodyPadTop = parseFloat(getComputedStyle(document.body).paddingTop || "0") || 0;
                  var contentHeight = contentEl ? contentEl.scrollHeight : 0;
                  var headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 0;
                  var footerHeight = footerEl ? footerEl.getBoundingClientRect().height : 0;
                  var measuredDocHeight = headerHeight + contentHeight + footerHeight + bodyPadTop + 24;
                  var fallbackDocHeight = Math.max(
                    document.body.scrollHeight,
                    document.documentElement.scrollHeight
                  );
                  var totalPages = Math.max(
                    1,
                    Math.ceil(Math.max(measuredDocHeight, fallbackDocHeight) / pageHeightPx) + 1
                  );

                  overlayRoot.innerHTML = "";
                  for (var p = 1; p <= totalPages; p++) {
                    var block = document.createElement("div");
                    block.className = "print-page-block";
                    var footer = document.createElement("div");
                    footer.className = "print-page-footer";
                    footer.innerHTML = '<div class="footer-logo-wrap"><img class="footer-logo" src="/assets/images/RahvanaLogo.png" alt="Rahvana"></div><span class="footer-page"></span>';
footer.querySelector(".footer-page").textContent = String(p);
                    block.appendChild(footer);
                    overlayRoot.appendChild(block);
                  }

                  document.body.classList.add("overlay-ready");
                }
              } catch (e) {
                // continue with native print if overlay generation fails
              }
              window.print();
              setTimeout(() => window.close(), 500);
            };
          </script>`
        );
        win.document.close();
      }
    };

    const handleDownloadWord = (text: string, title: string) => {
      let processText = text;
      if (title === "Action Plan") {
        processText += `\n\n**DISCLAIMER:** This action plan is based on your inputs and general guidance. It is not legal advice.\n`;
      }
      const content = generateHtmlContent(processText, title);
      const blob = new Blob(["\ufeff", content], {
        type: "application/msword",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `221g_Action_Plan.doc`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };

    // Checkbox state for the Packet Checklist tab
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
    const toggleCheck = (i: number) => setCheckedItems((prev) => ({ ...prev, [i]: !prev[i] }));

    // Pre-parse markdown text into structured blocks for correct rendering
    const renderMarkdown = (text: string, isChecklist = false) => {
      const lines = text.split("\n");
      const nodes: React.ReactNode[] = [];

      // First pass: group table rows
      let i = 0;
      while (i < lines.length) {
        const line = lines[i];

        // ── Custom Diagrams
        // if (line === "%%DIAGRAM_PROCESS%%") {
        //   nodes.push(
        //     <div key={i} className="my-8 py-6 px-4 bg-surface border border-line rounded-xl">
        //       <h4 className="text-center font-bold text-strong mb-6">Visa Processing Timeline</h4>
        //       <div className="flex flex-col md:flex-row items-center justify-between text-sm relative z-0">
        //         <div className="hidden md:block absolute top-1/2 left-8 right-8 h-0.5 bg-teal-200 dark:bg-brand/25 -z-10 -translate-y-1/2"></div>

        //         <div className="flex flex-col items-center bg-surface z-10 px-2 w-full md:w-1/4 mb-6 md:mb-0">
        //           <div className="w-10 h-10 rounded-full bg-teal-100 dark:bg-brand-soft border-2 border-teal-500 dark:border-brand text-brand-text flex items-center justify-center font-bold mb-3 shadow-sm">1</div>
        //           <span className="text-strong font-semibold text-center leading-tight">Submit<br/>Documents</span>
        //           <span className="text-xs text-subtle mt-1">Via Courier</span>
        //         </div>

        //         <div className="md:hidden w-0.5 h-6 bg-teal-200 dark:bg-brand/25 mb-6"></div>

        //         <div className="flex flex-col items-center bg-surface z-10 px-2 w-full md:w-1/4 mb-6 md:mb-0">
        //           <div className="w-10 h-10 rounded-full bg-warning-soft border-2 border-warning text-warning flex items-center justify-center font-bold mb-3 shadow-sm">2</div>
        //           <span className="text-strong font-semibold text-center leading-tight">Under<br/>Review</span>
        //           <span className="text-xs text-subtle mt-1">CEAC: Refused / AP</span>
        //         </div>

        //         <div className="md:hidden w-0.5 h-6 bg-teal-200 dark:bg-brand/25 mb-6"></div>

        //         <div className="flex flex-col items-center bg-surface z-10 px-2 w-full md:w-1/4 mb-6 md:mb-0">
        //           <div className="w-10 h-10 rounded-full bg-success-soft border-2 border-success text-success flex items-center justify-center font-bold mb-3 shadow-sm">3</div>
        //           <span className="text-strong font-semibold text-center leading-tight">Visa<br/>Approved</span>
        //           <span className="text-xs text-subtle mt-1">CEAC: Issued</span>
        //         </div>

        //         <div className="md:hidden w-0.5 h-6 bg-teal-200 dark:bg-brand/25 mb-6"></div>

        //         <div className="flex flex-col items-center bg-surface z-10 px-2 w-full md:w-1/4">
        //           <div className="w-10 h-10 rounded-full bg-info-soft border-2 border-info text-info flex items-center justify-center font-bold mb-3 shadow-sm">4</div>
        //           <span className="text-strong font-semibold text-center leading-tight">Passport<br/>Returned</span>
        //           <span className="text-xs text-subtle mt-1">Pickup/Delivery</span>
        //         </div>
        //       </div>
        //     </div>
        //   );
        //   i++;
        //   continue;
        // }

        // ── Headings
        if (line.startsWith("# ")) {
          nodes.push(
            <h1
              key={i}
              className="mt-6 mb-4 border-b border-line pb-2 text-2xl font-bold text-strong"
            >
              {line.substring(2)}
            </h1>
          );
          i++;
          continue;
        }
        if (line.startsWith("## ")) {
          nodes.push(
            <h2 key={i} className="mt-6 mb-3 text-xl font-bold text-brand-text">
              {line.substring(3)}
            </h2>
          );
          i++;
          continue;
        }
        if (line.startsWith("### ")) {
          nodes.push(
            <h3 key={i} className="mt-4 mb-2 text-base font-bold text-strong">
              {line.substring(4)}
            </h3>
          );
          i++;
          continue;
        }

        // Markdown table: collect all consecutive table lines
        if (line.match(/^\|.+\|$/) && !line.match(/^\|[-\s|]+\|$/)) {
          const headerCells = line
            .split("|")
            .filter((c) => c.trim() !== "")
            .map((c) => c.trim());
          const rows: string[][] = [];
          let j = i + 1;
          if (j < lines.length && lines[j].match(/^\|[-\s|]+\|$/)) j++; // skip separator
          while (
            j < lines.length &&
            lines[j].match(/^\|.+\|$/) &&
            !lines[j].match(/^\|[-\s|]+\|$/)
          ) {
            rows.push(
              lines[j]
                .split("|")
                .filter((c) => c.trim() !== "")
                .map((c) => c.trim())
            );
            j++;
          }
          nodes.push(
            <div key={i} className="my-4 overflow-hidden rounded-lg border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface">
                  <tr>
                    {headerCells.map((c, k) => (
                      <th
                        key={k}
                        className="border-r border-line px-4 py-3 font-semibold text-default last:border-r-0"
                      >
                        {renderInlineBold(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-surface">
                      {row.map((c, k) => (
                        <td
                          key={k}
                          className="border-r border-line/60 px-4 py-2.5 text-subtle last:border-r-0"
                        >
                          {renderInlineBold(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
          i = j;
          continue;
        }
        if (line.match(/^\|[-\s|]+\|$/)) {
          i++;
          continue;
        } // skip stray separators

        // Interactive Checkboxes (only in checklist tab)
        if (line.startsWith("☐ ")) {
          const idx = i;
          const label = line.substring(2);
          if (isChecklist) {
            nodes.push(
              <label key={i} className="group mb-2 flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={!!checkedItems[idx]}
                  onChange={() => toggleCheck(idx)}
                  className="h-4 w-4 cursor-pointer rounded accent-[var(--primary)]"
                />
                <span
                  className={`text-sm leading-snug transition-colors ${checkedItems[idx] ? "text-faint line-through" : "text-default"}`}
                >
                  {label}
                </span>
              </label>
            );
          } else {
            nodes.push(
              <div key={i} className="mb-2 flex items-start gap-2">
                <span className="mt-0.5 text-faint">&#9744;</span>
                <span className="text-sm leading-snug text-default">{label}</span>
              </div>
            );
          }
          i++;
          continue;
        }

        // ── Bullet list (starts with * or -)
        if (line.startsWith("* ") || line.startsWith("- ")) {
          const txt = line.substring(2).trim();
          nodes.push(
            <li key={i} className="mb-1.5 ml-5 list-disc text-sm text-default">
              {renderInlineBold(txt)}
            </li>
          );
          i++;
          continue;
        }

        // ── Numbered list
        if (line.match(/^\d+\.\s/)) {
          const txt = line.replace(/^\d+\.\s/, "");
          nodes.push(
            <li
              key={i}
              className="mb-1.5 ml-5 text-sm text-default"
              style={{ listStyleType: "decimal" }}
            >
              {renderInlineBold(txt)}
            </li>
          );
          i++;
          continue;
        }

        // ── Full-line bold (**text**)
        if (line.match(/^\*\*(.*?)\*\*$/)) {
          nodes.push(
            <p key={i} className="mt-3 mb-1 text-sm font-bold text-strong">
              {line.replace(/\*\*/g, "")}
            </p>
          );
          i++;
          continue;
        }

        // ── Empty line → spacer
        if (line.trim() === "") {
          nodes.push(<div key={i} className="h-3" />);
          i++;
          continue;
        }

        // ── Default paragraph (with inline bold handling)
        nodes.push(
          <p key={i} className="mb-1.5 text-sm leading-relaxed text-default">
            {renderInlineBold(line)}
          </p>
        );
        i++;
      }
      return nodes;
    };

    // Render inline **bold** text and badges
    const renderInlineBold = (text: string): React.ReactNode => {
      if (!text) return null;
      const regex =
        /(\*\*.*?\*\*|\bPetitioner & Beneficiary\b|\bBeneficiary\b(?!'s)|\bPetitioner\b(?!'s)|\bHousehold Member\b(?!'s)|\bJoint Sponsor\b(?!'s))/g;
      const parts = text.split(regex);
      return (
        <>
          {parts.map((p, j) => {
            if (!p) return null;
            if (p.startsWith("**") && p.endsWith("**")) {
              return (
                <strong key={j} className="font-semibold text-strong">
                  {p.slice(2, -2)}
                </strong>
              );
            }
            if (p === "Beneficiary") {
              return (
                <span
                  key={j}
                  className="mx-0.5 inline-flex items-center rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-100 dark:bg-indigo-950/40 px-1.5 py-0.5 text-[11px] font-medium text-indigo-800 dark:text-indigo-300"
                >
                  Beneficiary
                </span>
              );
            }
            if (p === "Petitioner") {
              return (
                <span
                  key={j}
                  className="mx-0.5 inline-flex items-center rounded border border-success/20 bg-success-soft px-1.5 py-0.5 text-[11px] font-medium text-success"
                >
                  Petitioner
                </span>
              );
            }
            if (p === "Petitioner & Beneficiary") {
              return (
                <span key={j} className="mx-0.5 inline-flex items-center gap-1">
                  <span className="inline-flex items-center rounded border border-success/20 bg-success-soft px-1.5 py-0.5 text-[11px] font-medium text-success">
                    Petitioner
                  </span>
                  <span className="inline-flex items-center rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-100 dark:bg-indigo-950/40 px-1.5 py-0.5 text-[11px] font-medium text-indigo-800 dark:text-indigo-300">
                    Beneficiary
                  </span>
                </span>
              );
            }
            if (p === "Household Member") {
              return (
                <span
                  key={j}
                  className="mx-0.5 inline-flex items-center rounded border border-purple-200 dark:border-purple-800 bg-purple-100 dark:bg-purple-950/40 px-1.5 py-0.5 text-[11px] font-medium text-purple-800 dark:text-purple-300"
                >
                  Household Member
                </span>
              );
            }
            if (p === "Joint Sponsor") {
              return (
                <span
                  key={j}
                  className="mx-0.5 inline-flex items-center rounded border border-warning/25 bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning"
                >
                  Joint Sponsor
                </span>
              );
            }
            return <span key={j}>{p}</span>;
          })}
        </>
      );
    };

    const docConfig = {
      actionPlan: {
        title: "Action Plan",
        subtitle: "Prioritized next steps and follow-up timeline.",
        icon: FileText,
      },
      checklist: {
        title: "Packet Checklist",
        subtitle: "Track required documents before final submission.",
        icon: ListChecks,
      },
      // coverLetter: {
      //   title: "Cover Letter",
      //   subtitle: "Ready-to-print letter for embassy packet assembly.",
      //   icon: Mail,
      // },
    } as const;

    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-gradient-to-r from-surface-sunken via-surface to-teal-100/80 dark:to-brand-soft p-5 md:p-6">
          <h2 className="text-2xl font-bold text-strong">Your 221(g) Response Package</h2>
          <p className="mt-1 text-sm text-subtle">
            Review each document, copy or print instantly, and finalize your response packet.
          </p>
        </div>

        <Tabs defaultValue="actionPlan" className="w-full">
          <TabsList className="mb-5 grid h-auto w-full grid-cols-1 gap-2 rounded-xl border border-line bg-surface p-2 sm:grid-cols-2">
            <TabsTrigger
              value="actionPlan"
              className="rounded-lg py-2.5 text-default data-[state=active]:bg-surface-raised data-[state=active]:text-brand-text data-[state=active]:shadow-sm"
            >
              Action Plan
            </TabsTrigger>
            <TabsTrigger
              value="checklist"
              className="rounded-lg py-2.5 text-default data-[state=active]:bg-surface-raised data-[state=active]:text-brand-text data-[state=active]:shadow-sm"
            >
              Packet Checklist
            </TabsTrigger>
            {/* <TabsTrigger
              value="coverLetter"
              className="rounded-lg py-2.5 text-default data-[state=active]:bg-surface-raised data-[state=active]:text-brand-text data-[state=active]:shadow-sm"
            >
              Cover Letter
            </TabsTrigger> */}
          </TabsList>

          {(["actionPlan", "checklist"] as const).map((key) => {
            const config = docConfig[key];
            const Icon = config.icon;

            return (
              <TabsContent key={key} value={key} className="mt-0">
                <div className="mb-4 flex flex-col gap-3 rounded-xl border border-line bg-surface-raised p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg border border-teal-200 dark:border-brand/30 bg-brand-soft p-2 text-brand-text">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-strong">{config.title}</h3>
                      <p className="text-xs text-subtle">{config.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(outputs[key])}
                    >
                      <CopyIcon className="mr-2 h-3.5 w-3.5" />
                      Copy
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownloadPDF(outputs[key], config.title)}
                      className="border-teal-200 dark:border-brand/30 text-brand-text hover:bg-brand-soft"
                    >
                      <FileText className="mr-2 h-3.5 w-3.5" />
                      Download as PDF
                    </Button>
                    <Button
                      className="bg-primary text-primary-foreground hover:bg-brand-hover"
                      size="sm"
                      onClick={() => handleDownloadWord(outputs[key], config.title)}
                    >
                      <FileDown className="mr-2 h-3.5 w-3.5" />
                      Download as Word
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-surface-raised p-6 text-sm shadow-sm md:p-8">
                  {renderMarkdown(outputs[key], key === "checklist")}
                </div>
              </TabsContent>
            );
          })}
        </Tabs>

        <div className="rounded-xl border border-warning/25 bg-warning-soft p-4 text-sm text-warning italic">
          <strong>Important:</strong> These documents are generated from your inputs. Always follow
          your embassy&apos;s 221(g) letter if instructions differ.
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-2">
          <Button variant="outline" onClick={goBack}>
            ← Back to Review
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowResetModal(true)}
            className="border-danger/40 text-danger transition-colors hover:border-danger/50 hover:bg-danger-soft hover:text-danger"
          >
            Start Over
          </Button>
        </div>
      </div>
    );
  };

  // ──────────────────────────────────────────────
  // Main render
  // ──────────────────────────────────────────────
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">{bare ? <CompactStepper /> : <ProgressIndicator />}</div>
        <div className={bare ? "hidden" : "flex items-center gap-2 self-start"}>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowResetModal(true)}
            className="border-line-strong text-subtle hover:text-danger hover:border-danger/40 hover:bg-danger-soft text-xs"
            title="Clear and reset 221(g) planner"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Start Over
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowWelcome(true)}
            className="border-line-strong text-default hover:bg-surface-sunken text-xs"
          >
            <CircleHelp className="mr-1.5 h-3.5 w-3.5" />
            What&apos;s this?
          </Button>
        </div>
      </div>
      <div
        className={
          bare
            ? "border-t border-line/60 pt-6"
            : "bg-card border-border overflow-hidden rounded-2xl border shadow-2xl"
        }
      >
        <div className={bare ? "" : "p-6 md:p-10"}>
          {/* ── Step 1: Case Basics (inlined to prevent re-mount focus loss) ── */}
          {currentStep === 1 && (
            <div>
              <div>
                <h2 className="text-foreground text-xl font-semibold tracking-tight">Case Basics</h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  Provide your basic case information to personalise your action plan.
                </p>
              </div>

              <div className="mt-6 divide-y divide-line/60 border-t border-line/60">
                <CaseSection
                  title="Visa and interview"
                  description="From your interview appointment and the 221(g) letter."
                >
                  <div>
                    <FieldLabel title="Visa Type" htmlFor="visaType" />
                    <CustomDropdown
                      triggerClassName={DROPDOWN_TRIGGER}
                      maxLabelWidth="max-w-full"
                      id="visaType"
                      value={formData.visaType}
                      onChange={(v) => handleField("visaType", v)}
                      options={VISA_TYPES}
                      placeholder="Select..."
                    />
                  </div>

                  <div>
                    <FieldLabel title="Visa Category" htmlFor="visaCategory" />
                    <CustomDropdown
                      triggerClassName={DROPDOWN_TRIGGER}
                      maxLabelWidth="max-w-full"
                      id="visaCategory"
                      value={formData.visaCategory}
                      onChange={(v) => handleField("visaCategory", v)}
                      options={VISA_CATEGORIES}
                      placeholder="Select..."
                      collapseWhenSingle
                    />
                  </div>

                  {formData.visaCategory === "other" && (
                    <div className="sm:col-span-2">
                      <FieldLabel title="Specify Other Category" htmlFor="visaTypeOther" required={false} />
                      <Input
                        id="visaTypeOther"
                        value={formData.visaTypeOther}
                        onChange={(e) => handleField("visaTypeOther", e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  <div>
                    <FieldLabel title="Interview Date" htmlFor="interviewDate" />
                    <Input
                      id="interviewDate"
                      type="date"
                      value={formData.interviewDate}
                      onChange={(e) => handleField("interviewDate", e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <FieldLabel title="Current CEAC Status" htmlFor="ceacStatus" required={false} />
                    <CustomDropdown
                      triggerClassName={DROPDOWN_TRIGGER}
                      maxLabelWidth="max-w-full"
                      id="ceacStatus"
                      value={formData.ceacStatus}
                      onChange={(v) => handleField("ceacStatus", v)}
                      options={CEAC_STATUSES}
                      placeholder="Select..."
                    />
                  </div>

                  {/* Embassy Combobox */}
                  <div className="sm:col-span-2">
                    <FieldLabel title="Consular Post / Embassy Location" htmlFor="consularPost" />

                    <div className="relative" ref={embassyRef}>
                      <div className="relative">
                        <MapPin className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                        <Input
                          id="consularPost"
                          autoComplete="off"
                          value={embassySearchText}
                          onChange={(e) => handleEmbassyInputChange(e.target.value)}
                          onFocus={() => setShowEmbassySuggestions(true)}
                          placeholder="Search embassy or country"
                          className={`${INPUT_BASE} pr-9! pl-9!`}
                        />
                        <ChevronDown
                          className={`text-muted-foreground absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 transition-transform ${showEmbassySuggestions ? "rotate-180" : ""}`}
                        />
                      </div>

                      {showEmbassySuggestions && (
                        <div className="border-border bg-popover absolute z-50 mt-1 w-full overflow-hidden rounded-xl border shadow-xl">
                          {/* Search hint */}
                          {embassySearchText && (
                            <div className="border-border bg-muted/40 flex items-center gap-2 border-b px-3 py-2">
                              <Search className="text-muted-foreground h-3.5 w-3.5" />
                              <span className="text-muted-foreground text-xs">
                                Showing results for &quot;{embassySearchText}&quot;
                              </span>
                            </div>
                          )}
                          <div className="max-h-64 overflow-y-auto">
                            {filteredEmbassies.length === 0 ? (
                              <div className="text-muted-foreground px-4 py-6 text-center text-sm">
                                <MapPin className="mx-auto mb-2 h-6 w-6 opacity-40" />
                                No embassy found. You can type a custom location.
                              </div>
                            ) : (
                              (() => {
                                const grouped: Record<string, typeof filteredEmbassies> = {};
                                filteredEmbassies.forEach((e) => {
                                  if (!grouped[e.country]) grouped[e.country] = [];
                                  grouped[e.country].push(e);
                                });
                                return Object.entries(grouped).map(([country, items]) => (
                                  <div key={country}>
                                    <div className="text-muted-foreground bg-muted/50 sticky top-0 px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase">
                                      {country}
                                    </div>
                                    {items.map((embassy) => (
                                      <button
                                        key={embassy.value}
                                        type="button"
                                        className={`hover:bg-primary/5 focus:bg-primary/5 flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors focus:outline-none ${
                                          formData.consularPost === embassy.value
                                            ? "bg-primary/10 text-primary font-semibold"
                                            : "text-foreground"
                                        }`}
                                        onMouseDown={(e) => {
                                          e.preventDefault(); // prevent input blur
                                          handleEmbassySelect(embassy.value);
                                        }}
                                      >
                                        <MapPin className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                                        {embassy.label}
                                        {formData.consularPost === embassy.value && (
                                          <Check className="text-primary ml-auto h-3.5 w-3.5" />
                                        )}
                                      </button>
                                    ))}
                                  </div>
                                ));
                              })()
                            )}
                          </div>
                          {/* Custom entry option */}
                          {embassySearchText &&
                            !EMBASSY_OPTIONS.find(
                              (e) => e.value.toLowerCase() === embassySearchText.toLowerCase()
                            ) && (
                              <div className="border-border border-t">
                                <button
                                  type="button"
                                  className="text-muted-foreground hover:bg-muted/50 flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleEmbassySelect(embassySearchText);
                                  }}
                                >
                                  <Search className="h-3.5 w-3.5 shrink-0" />
                                  Use &quot;{embassySearchText}&quot; as custom location
                                </button>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  </div>
                </CaseSection>

                <CaseSection
                  title="Applicant details"
                  description="Optional. Used to label your packet so it matches the letter."
                >
                  <div>
                    <FieldLabel title="Case Number" htmlFor="caseNumber" required={false} />
                    <Input
                      id="caseNumber"
                      value={formData.caseNumber}
                      onChange={(e) => handleField("caseNumber", e.target.value.toUpperCase())}
                      className={`${INPUT_CLASS} ${caseNumberError ? "border-red-500! focus-visible:ring-danger/60" : ""}`}
                      placeholder="e.g. ISL2024123456"
                    />
                    {caseNumberError && (
                      <p className="mt-1.5 text-xs text-danger">{caseNumberError}</p>
                    )}
                  </div>
                  <div>
                    <FieldLabel title="Beneficiary Name" htmlFor="beneficiaryName" required={false} />
                    <Input
                      id="beneficiaryName"
                      value={formData.beneficiaryName}
                      onChange={(e) => handleField("beneficiaryName", e.target.value)}
                      placeholder="e.g. Candidate 1 (Mother)"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <FieldLabel title="Passport Number" htmlFor="passportNumber" required={false} />
                    <Input
                      id="passportNumber"
                      value={formData.passportNumber}
                      onChange={(e) => handleField("passportNumber", e.target.value)}
                      placeholder="AA1234567"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <FieldLabel title="Date of Birth" htmlFor="dateOfBirth" required={false} />
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={formData.dateOfBirth}
                      max={
                        new Date(new Date().setFullYear(new Date().getFullYear() - 1))
                          .toISOString()
                          .split("T")[0]
                      }
                      min={
                        new Date(new Date().setFullYear(new Date().getFullYear() - 120))
                          .toISOString()
                          .split("T")[0]
                      }
                      onChange={(e) => handleDobChange(e.target.value)}
                      className={`${INPUT_CLASS} ${dobError ? "border-red-500! focus-visible:ring-danger/60" : ""}`}
                    />
                    {dobError && <p className="mt-1.5 text-xs text-danger">{dobError}</p>}
                  </div>
                </CaseSection>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-line/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-muted-foreground text-xs">
                  <span className="text-danger">*</span> Required
                </p>
                <Button
                  onClick={goNext}
                  className="h-11 px-6"
                  disabled={
                    !formData.visaType ||
                    !formData.visaCategory ||
                    !formData.interviewDate ||
                    !formData.consularPost ||
                    !!dobError ||
                    !!caseNumberError
                  }
                >
                  Continue to Checklist
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          {/* ── Step 2: Replicate Checklist ── */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <Actual221GFormChecker
                selectedItems={selected221gItems}
                onSelectionChange={setSelected221gItems}
                onNext={goNext}
                smartModeEnabled={smartModeEnabled}
                consularPost={formData.consularPost}
                visaType={formData.visaType}
              />
              <div className="flex gap-3 border-t pt-4">
                <Button variant="outline" onClick={goBack}>
                  ← Back
                </Button>
                <Button
                  onClick={goNext}
                  className="bg-primary hover:bg-primary/90 ml-auto shadow-lg"
                  disabled={Object.values(selected221gItems).filter((v) => Boolean(v)).length === 0}
                >
                  Continue to Review →
                </Button>
              </div>
              <div style={{ display: "none" }}>
                <Button variant="outline" onClick={goBack}>
                  ← Back
                </Button>
              </div>
            </div>
          )}
          {currentStep === 3 && (
            <ResultGate
              feature="action_221g"
              standaloneToolId={isJourney ? undefined : "221g-planner"}
              planTier={isJourney ? (journeyTier ?? journeyContext?.subscriptionTier) : undefined}
              title="Unlock Your Full 221(g) Results"
              description="Upgrade to Executive to review your case response details, next steps, and generate your custom document packet."
              hint="Included with Executive, along with advanced tools and support."
            >
              <StepReviewGenerate />
            </ResultGate>
          )}
          {currentStep === 4 && (
            <ResultGate
              feature="action_221g"
              standaloneToolId={isJourney ? undefined : "221g-planner"}
              planTier={isJourney ? (journeyTier ?? journeyContext?.subscriptionTier) : undefined}
              title="Your Action Packet Is Ready"
              description="Upgrade to Executive to download, print, or copy your personalized 221(g) response plan and document packet checklist."
              hint="Included with Executive, along with advanced tools and support."
            >
              <StepExportPacket />
            </ResultGate>
          )}
        </div>
      </div>

      <NarrativeModal
        isOpen={showWelcome}
        onClose={handleCloseWelcome}
        onComplete={handleStartWizard}
        dontShowAgain={dontShowAgain}
        onDontShowAgainChange={setDontShowAgain}
        variant="221g"
      />

      <ConfirmationModal
        open={showResetModal}
        onOpenChange={setShowResetModal}
        title="Start Over?"
        description="This will permanently erase all your current progress, your case details, selected checklist items, and any generated documents. This action cannot be undone."
        confirmText="Yes, Start Over"
        cancelText="Cancel"
        confirmVariant="danger"
        onConfirm={resetWizard}
      />
    </div>
  );
}

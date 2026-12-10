"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ResultPage } from "./ResultPage";
import { InterviewPrepOutput } from "@/lib/interview-prep";
import { Loader } from "@/components/ui/spinner";
import { ToastProvider } from "@/app/components/shared/ToastProvider";
import { useJourneyEnvironment } from "@/lib/hooks/useJourneyEnvironment";
import { usePlan } from "@/app/context/PlanContext";

export interface InterviewPrepResultPageProps {
  sessionId?: string | null;
  onRestart?: () => void;
  isEmbedded?: boolean;
  toolHref?: string | null;
}

export default function InterviewPrepResultPage({
  sessionId: propSessionId,
  onRestart: propOnRestart,
  isEmbedded: propIsEmbedded,
  toolHref,
}: InterviewPrepResultPageProps = {}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<InterviewPrepOutput | null>(null);
  const [sessionId, setSessionIdState] = useState<string | null>(propSessionId || null);
  const [sessionCategory, setSessionCategory] = useState<string | null>(null);
  const [isStandaloneSession, setIsStandaloneSession] = useState(false);
  const plan = usePlan();
  const router = useRouter();
  const journeyEnv = useJourneyEnvironment();
  const isEmbedded = Boolean(propIsEmbedded || journeyEnv.isInsideJourney);

  useEffect(() => {
    const fetchSessionData = async () => {
      try {
        let sId = propSessionId;

        if (!sId && toolHref && toolHref.includes("?")) {
          const p = new URLSearchParams(toolHref.split("?")[1]);
          sId = p.get("sessionId");
        }

        if (!sId && typeof window !== "undefined") {
          const urlParams = new URLSearchParams(window.location.search);
          sId = urlParams.get("sessionId");
        }

        if (!sId) {
          setError("Session ID is required");
          setLoading(false);
          return;
        }

        setSessionIdState(sId);

        // Fetch the session data with results
        const response = await fetch(`/api/interview-prep/sessions/${sId}`);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to fetch session data");
        }

        const data = await response.json();
        setSessionCategory(
          typeof data.session?.category_slug === "string" ? data.session.category_slug : null
        );
        setIsStandaloneSession(!isEmbedded && data.session?.source === "tool");

        // Check if session has interview results
        if (data.session && data.session.interview_prep_results) {
          const prepOutput: InterviewPrepOutput = {
            sessionId: sId,
            questions: data.session.interview_prep_results.generated_questions || [],
            summary: {
              totalQuestions: data.session.interview_prep_results.generated_questions?.length || 0,
              applicableQuestions:
                data.session.interview_prep_results.generated_questions?.length || 0,
              categories: Array.from(
                new Set(
                  (data.session.interview_prep_results.generated_questions || []).map(
                    (q: any) => q.category
                  )
                )
              ),
            },
          };
          setResults(prepOutput);
        } else if (data.session && !data.session.completed) {
          // Session is incomplete / in-progress (questions not finished yet):
          // Immediately redirect to the questionnaire so user continues where they left off!
          const targetUrl = isEmbedded
            ? `/interview-prep?sessionId=${sId}&source=journey`
            : `/interview-prep?sessionId=${sId}`;
          router.replace(targetUrl);
          return;
        } else {
          setError(
            "No interview results found for this session. Please complete the interview preparation first."
          );
        }
      } catch (err) {
        console.error("Error fetching session data:", err);
        setError(err instanceof Error ? err.message : "An error occurred loading session");
      } finally {
        setLoading(false);
      }
    };

    fetchSessionData();
  }, [propSessionId, toolHref]);

  // Legacy purchase covering this session's category (or the bare
  // all-categories add-on). Standalone only; the wallet unlock is read in ResultPage.
  const hasLegacyCategoryPurchase =
    !isEmbedded &&
    !!sessionCategory &&
    plan.purchasedAddons.some(
      (id) => id === "interview-prep" || id === `interview-prep:${sessionCategory}`
    );
  const standaloneGranted = hasLegacyCategoryPurchase || isStandaloneSession;

  const handleRestart = () => {
    if (propOnRestart) {
      propOnRestart();
    } else if (sessionId) {
      router.push(`/interview-prep?sessionId=${sessionId}`);
    } else if (!isEmbedded) {
      router.push("/interview-prep");
    }
  };

  if (loading) {
    return (
      <ToastProvider>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader size="lg" text="Loading session..." />
        </div>
      </ToastProvider>
    );
  }

  if (error) {
    return (
      <ToastProvider>
        <div className={`site-main-px ${isEmbedded ? "py-4" : "site-main-py mt-20"} flex min-h-[60vh] items-center justify-center bg-gradient-to-br from-surface via-surface-raised to-brand-soft/40`}>
          <div className="w-full max-w-xl">
            <div className="overflow-hidden rounded-3xl border border-line bg-surface-raised shadow-xl shadow-line/50">
              <div className="px-6 py-10 text-center sm:px-10 sm:py-12">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-danger-soft">
                  <svg
                    className="h-8 w-8 text-danger"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-strong">
                  Unable to Load Your Interview
                </h2>

                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-subtle sm:text-base">
                  We couldn&apos;t load your interview preparation session. Please try again or
                  start a new session.
                </p>

                <div className="mx-auto mt-5 max-w-md rounded-xl border border-danger/15 bg-danger-soft/70 px-4 py-3">
                  <p className="text-sm font-medium text-danger">{error}</p>
                </div>

                <div className="mt-7 flex justify-center">
                  <button
                    onClick={handleRestart}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-rahvana-primary px-6 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-rahvana-primary-dark hover:shadow-md focus:ring-2 focus:ring-brand/30 focus:ring-offset-2 focus:outline-none"
                  >
                    Resume Interview Prep
                  </button>
                </div>

                <p className="mt-5 text-xs text-faint">
                  Your previous session may still be available from My Sessions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </ToastProvider>
    );
  }

  if (!results || results.questions.length === 0) {
    return (
      <ToastProvider>
        <div className={`site-main-px ${isEmbedded ? "py-4" : "site-main-py"} flex min-h-[60vh] items-center justify-center bg-gradient-to-br from-surface via-surface-raised to-warning-soft/30`}>
          <div className="w-full max-w-xl">
            <div className="overflow-hidden rounded-3xl border border-line bg-surface-raised shadow-xl shadow-line/50">
              <div className="px-6 py-10 text-center sm:px-10 sm:py-12">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-warning-soft">
                  <svg
                    className="h-8 w-8 text-warning"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8v4" />
                    <path d="M12 16h.01" />
                  </svg>
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-strong">
                  No Results Available
                </h2>

                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-subtle sm:text-base">
                  We couldn&apos;t find any interview results for this session. You can start a new
                  interview preparation session to continue.
                </p>

                <div className="mx-auto mt-5 max-w-md rounded-xl border border-warning/20 bg-warning-soft/70 px-4 py-3">
                  <p className="text-sm font-medium text-warning">
                    This session doesn&apos;t contain any completed interview results yet.
                  </p>
                </div>

                <div className="mt-7 flex justify-center">
                  <button
                    onClick={handleRestart}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-rahvana-primary px-6 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-rahvana-primary-dark hover:shadow-md focus:ring-2 focus:ring-brand/30 focus:ring-offset-2 focus:outline-none"
                  >
                    Start New Interview Prep
                  </button>
                </div>

                <p className="mt-5 text-xs text-faint">
                  You can also return to My Sessions to review your existing sessions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </ToastProvider>
    );
  }

  return (
    <div className={`container mx-auto ${isEmbedded ? "mt-2" : "mt-16"}`}>
      <ToastProvider>
        <ResultPage
          sessionId={sessionId || ""}
          results={results}
          onRestart={handleRestart}
          isStandalone={!isEmbedded}
          standaloneGranted={standaloneGranted}
        />
      </ToastProvider>
    </div>
  );
}

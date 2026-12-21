"use client";

import React, { useState } from "react";
import { FileText, Layout, Users, IdCard, Plane, ArrowRight, Loader2 } from "lucide-react";
import { JourneyAccessModal, useIsJourneyPurchased } from "@/app/components/shared/JourneyAccessModal";

export function HomeSection({
  onNavigate,
  isSignedIn,
}: {
  onNavigate: (section: string) => void;
  isSignedIn: boolean;
}) {
  const [showJourneyModal, setShowJourneyModal] = useState(false);
  const isIr1Purchased = useIsJourneyPurchased("IR-1");

  return (
    <section id="home" className="block">
      <div className="w-full px-6 py-8 md:py-12">
        {/* Hero */}
        <div className="mb-[60px] rounded-xl bg-linear-to-br from-[var(--hcb-0d9488)]/10 to-[var(--hcb-f59e0b)]/10 px-6 py-20 text-center">
          <h1 className="mb-4 text-3xl leading-tight font-extrabold text-strong md:text-5xl">
            Your U.S. visa journey, guided step-by-step
          </h1>
          <p className="mx-auto mb-8 max-w-[700px] text-lg text-subtle md:text-xl">
            Navigate complex immigration processes with confidence. From petition to visa, we`re
            with you every step of the way.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              className="cursor-pointer rounded-lg bg-[var(--hcb-0d9488)] px-8 py-4 text-base font-semibold text-white no-underline transition-all hover:-translate-y-px hover:bg-[var(--hcb-0f766e)] hover:shadow-md"
              onClick={() => onNavigate("journeys")}
              suppressHydrationWarning
            >
              Explore Visa Journeys →
            </button>
            {isSignedIn && (
              <button
                className="cursor-pointer rounded-lg bg-[var(--hcb-0d9488)] px-8 py-4 text-base font-semibold text-white no-underline transition-all hover:-translate-y-px hover:bg-[var(--hcb-0f766e)] hover:shadow-md"
                onClick={() => onNavigate("dashboard")}
                suppressHydrationWarning
              >
                Go to Dashboard
              </button>
            )}
          </div>
        </div>

        {/* How It Works */}
        <h2 className="mb-10 text-center text-3xl font-bold">How Rahvana Works</h2>
        <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <h3 className="mb-3 text-xl font-bold">1. Choose Your Journey</h3>
            <p className="mb-4 text-subtle">
              Select your visa type (IR-1 spouse, IR-5 parents, K-1 fiancé, and more). We`ll show
              you exactly what to expect.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <h3 className="mb-3 text-xl font-bold">2. Follow Step-by-Step</h3>
            <p className="mb-4 text-subtle">
              Each journey is broken into clear stages and steps. No legal jargon-just plain
              guidance on what to do, when, and how.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <h3 className="mb-3 text-xl font-bold">3. Track Your Progress</h3>
            <p className="mb-4 text-subtle">
              Mark steps complete, use integrated tools, watch tutorials, and see your progress
              grow. You`re never lost.
            </p>
          </div>
        </div>

        {/* Journey Preview */}
        <h2 className="mt-[60px] mb-10 text-center text-3xl font-bold">Available Journeys</h2>
        <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute top-4 right-4 rounded-full bg-[var(--hcb-10b981)] px-3 py-1 text-xs font-semibold text-white">
              Active
            </div>
            <h3 className="mb-3 text-xl font-bold">🇺🇸 IR-1/CR-1 Spouse Visa</h3>
            <p className="mb-4 text-subtle">
              Bring your spouse to the U.S. via consular processing. Full roadmap for Pakistani
              beneficiaries.
            </p>
            {isIr1Purchased ? (
              <button
                className="cursor-pointer rounded-lg bg-[var(--hcb-0d9488)] px-6 py-3 text-[15px] font-semibold text-white no-underline transition-all hover:-translate-y-px hover:bg-[var(--hcb-0f766e)] hover:shadow-md"
                onClick={() => onNavigate("ir1-journey")}
                suppressHydrationWarning
              >
                Go to Journey →
              </button>
            ) : (
              <>
                <button
                  className="cursor-pointer rounded-lg bg-[var(--hcb-0d9488)] px-6 py-3 text-[15px] font-semibold text-white no-underline transition-all hover:-translate-y-px hover:bg-[var(--hcb-0f766e)] hover:shadow-md"
                  onClick={() => setShowJourneyModal(true)}
                  suppressHydrationWarning
                >
                  Open Journey →
                </button>
                <JourneyAccessModal
                  open={showJourneyModal}
                  onOpenChange={setShowJourneyModal}
                  journeyTitle="IR-1/CR-1 Spouse Visa"
                  onViewJourney={() => onNavigate("ir1-journey")}
                  plansHref="/pricing?visa=IR-1%20%2F%20CR-1"
                />
              </>
            )}
          </div>
          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute top-4 right-4 rounded-full bg-slate-400 px-3 py-1 text-xs font-semibold text-white">
              Coming Soon
            </div>
            <h3 className="mb-3 text-xl font-bold text-strong">👪 IR-5 Parents Visa</h3>
            <p className="mb-4 text-subtle">
              Sponsor your parents to join you in the U.S. Complete petition and consular guide.
            </p>
            <button
              className="hover:border-primary rounded-lg border border-line bg-surface-raised px-6 py-3 text-[15px] font-semibold text-strong transition-all"
              disabled
            >
              Coming Soon
            </button>
          </div>
          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute top-4 right-4 rounded-full bg-slate-400 px-3 py-1 text-xs font-semibold text-white">
              Coming Soon
            </div>
            <h3 className="mb-3 text-xl font-bold text-strong">💍 K-1 Fiancé Visa</h3>
            <p className="mb-4 text-subtle">
              Bring your fiancé to marry in the U.S. Petition through interview and adjustment.
            </p>
            <button
              className="hover:border-primary rounded-lg border border-line bg-surface-raised px-6 py-3 text-[15px] font-semibold text-strong transition-all"
              disabled
            >
              Coming Soon
            </button>
          </div>
        </div>

        {/* Helpful Tools */}
        <h2 className="mt-[60px] mb-10 text-center text-3xl font-bold">
          Helpful Tools at Every Stage
        </h2>
        <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <h3 className="mb-3 text-xl font-bold">📸 Photo Booth</h3>
            <p className="mb-4 text-subtle">Make a compliant passport/visa photo in minutes.</p>
            <div className="bg-primary/10 text-primary inline-flex rounded-full px-4 py-2 text-xs font-semibold">
              Free
            </div>
          </div>

          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <h3 className="mb-3 text-xl font-bold">📄 </h3>
            <p className="mb-4 text-subtle">
              CEAC-friendly filenames generated instantly from plain descriptions.
            </p>
            <div className="bg-primary/10 text-primary inline-flex rounded-full px-4 py-2 text-xs font-semibold">
              Free
            </div>
          </div>

          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <h3 className="mb-3 text-xl font-bold">🎯 Photo Booth </h3>
            <p className="mb-4 text-subtle">
              50+ actual embassy questions with suggested answers and tips.
            </p>
            <div className="inline-flex rounded-full bg-orange-100 px-4 py-2 text-xs font-semibold text-orange-500">
              ⭐ Premium
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function VisaCategorySection({ onNavigate }: { onNavigate: (section: string) => void }) {
  return (
    <section id="journeys" className="block">
      <div className="w-full px-6 py-8 md:py-12">
        <h1 className="mb-4 text-[40px] font-bold">Visa Category</h1>
        <p className="mb-12 text-lg text-subtle">
          Choose your visa type to start your guided journey.
        </p>

        <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute top-4 right-4 rounded-full bg-[var(--hcb-10b981)] px-3 py-1 text-xs font-semibold text-white">
              Active
            </div>
            <h3 className="mb-4 text-xl font-bold">🇺🇸 IR-1/CR-1 Spouse Visa</h3>
            <div className="mb-4 text-subtle">
              <p>
                <strong>For:</strong> U.S. citizens petitioning foreign spouse
              </p>
              <p>
                <strong>Timeline:</strong> 18-36 months average
              </p>
              <p>
                <strong>Process:</strong> USCIS → NVC → Consular Interview → Visa
              </p>
            </div>
            <p className="mt-3 text-subtle">
              Complete roadmap for Pakistani beneficiaries via U.S. Embassy Islamabad with
              stage-by-stage guidance, document vault, and tools.
            </p>
            <button
              className="mt-4 w-full cursor-pointer rounded-lg bg-[var(--hcb-0d9488)] px-8 py-4 text-base font-semibold text-white no-underline transition-all hover:-translate-y-px hover:bg-[var(--hcb-0f766e)] hover:shadow-md"
              onClick={() => onNavigate("ir1-journey")}
              suppressHydrationWarning
            >
              Start IR-1 Journey →
            </button>
          </div>

          <div className="relative rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute top-4 right-4 rounded-full bg-slate-400 px-3 py-1 text-xs font-semibold text-white">
              Waitlist
            </div>
            <h3 className="mb-4 text-xl font-bold">👪 IR-5 Parents Visa</h3>
            <div className="mb-4 text-subtle">
              <p>
                <strong>For:</strong> U.S. Citizens (21+) petitioning parents
              </p>
              <p>
                <strong>Timeline:</strong> 12-24 months average
              </p>
              <p>
                <strong>Process:</strong> USCIS → NVC → Consular Interview → Visa
              </p>
            </div>
            <p className="mt-3 text-subtle">
              Step-by-step guidance for parent visa applications. Specialized help for older
              applicants and NADRA document verification.
            </p>
            <button
              className="mt-4 w-full cursor-not-allowed rounded-lg border border-line bg-surface-raised px-8 py-4 text-base font-semibold text-strong transition-all"
              disabled
            >
              Coming Soon
            </button>
          </div>
        </div>

        <div className="mt-10 rounded-xl border-2 border-dashed border-line bg-surface px-6 py-16 text-center">
          <h3 className="mb-2 text-xl font-bold text-faint">More Categories Coming Soon</h3>
          <p className="text-base text-subtle">
            K-1 Fiancé, F2A Spouse/Child of LPR, and Student Visas are under development.
          </p>
        </div>
      </div>
    </section>
  );
}

export function ToolsSection() {
  const tools = [
    {
      title: "Photo Booth",
      desc: "Make a compliant passport/visa photo in minutes.",
      tags: [
        { label: "Free", color: "bg-[var(--hcb-d1fae5)] text-[var(--hcf-065f46)]" },
        { label: "Stage I, II, III", color: "bg-[var(--hcb-dbeafe)] text-[var(--hcf-1e40af)]" },
      ],
    },
    {
      title: "PDF Tool Kit",
      desc: "Merge • compress • convert • edit, all in one toolkit.",
      tags: [
        { label: "Free", color: "bg-[var(--hcb-d1fae5)] text-[var(--hcf-065f46)]" },
        { label: "Stage II", color: "bg-[var(--hcb-dbeafe)] text-[var(--hcf-1e40af)]" },
      ],
    },
    {
      title: "Sponsorship Calculator",
      desc: "Auto-check income/assets and tell you what you still need.",
      tags: [
        { label: "Free", color: "bg-[var(--hcb-d1fae5)] text-[var(--hcf-065f46)]" },
        { label: "Stage II", color: "bg-[var(--hcb-dbeafe)] text-[var(--hcf-1e40af)]" },
      ],
    },
  ];

  return (
    <section id="tools" className="block">
      <div className="w-full px-6 py-8 md:py-12">
        <h1 className="mb-4 text-[40px] font-bold">Immigration Tools</h1>
        <p className="mb-12 text-lg text-subtle">
          Free technical tools to help you prepare your application documents.
        </p>

        <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool, idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <h3 className="mb-3 text-xl font-bold">{tool.title}</h3>
                <p className="mb-4 text-subtle">{tool.desc}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {tool.tags.map((tag, tIdx) => (
                    <span
                      key={tIdx}
                      className={`rounded-full px-3 py-1 text-[13px] font-semibold ${tag.color}`}
                    >
                      {tag.label}
                    </span>
                  ))}
                </div>
              </div>
              <button className="mt-6 w-fit cursor-pointer rounded-lg bg-[var(--hcb-0d9488)] px-6 py-3 text-[15px] font-semibold text-white no-underline transition-all hover:-translate-y-px hover:bg-[var(--hcb-0f766e)] hover:shadow-md">
                Open Tool →
              </button>
            </div>
          ))}
        </div>

        <h3 className="mt-12 mb-6 text-xl font-bold">📝 Templates & Generators</h3>
        <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface-raised p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
            <h3 className="mb-3 text-xl font-bold">Cover Letter Generator</h3>
            <p className="mb-4 text-sm text-subtle">
              Create perfect cover letters for USCIS and NVC packages. Pre-filled with
              Pakistan-specific requirements.
            </p>
            <button className="rounded-lg border border-line px-5 py-2 text-[13px] font-semibold transition-colors hover:border-[var(--hcl-0d9488)]">
              Start Generator
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PricingSection() {
  return (
    <section id="pricing" className="block">
      <div className="w-full px-6 py-8 md:py-12">
        <h1 className="mb-4 text-center text-[40px] font-bold">Plain Pricing</h1>
        <p className="mb-12 text-center text-lg text-subtle">
          Use the roadmap for free. Upgrade for automation and experts.
        </p>

        <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface-raised p-8 text-center shadow-sm">
            <h3 className="mb-2 text-xl font-bold">Rahvana Core</h3>
            <div className="my-4 text-[48px] font-bold text-[var(--hcf-0d9488)]">
              $0 <span className="text-sm font-normal text-faint">Free Forever</span>
            </div>
            <ul className="my-8 space-y-3 text-left">
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Full IR-1/CR-1 Step Roadmap
              </li>
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Pakistan Specific Checklists
              </li>
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Browser Progress Saving
              </li>
            </ul>
            <button className="w-full rounded-lg border border-line bg-surface-raised px-6 py-4 font-bold transition-colors hover:border-[var(--hcl-0d9488)]">
              Get Started Free
            </button>
          </div>

          <div className="relative scale-105 rounded-xl border-2 border-[var(--hcl-0d9488)] bg-surface-raised p-8 text-center shadow-xl">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[var(--hcb-0d9488)] px-4 py-1 text-xs font-bold text-white uppercase">
              Popular
            </div>
            <h3 className="mb-2 text-xl font-bold">Rahvana Plus</h3>
            <div className="my-4 text-[48px] font-bold text-[var(--hcf-0d9488)]">
              $9.99 <span className="text-sm font-normal text-faint">one-time</span>
            </div>
            <ul className="my-8 space-y-3 text-left">
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Everything in Core
              </li>
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Cloud Backup (Cross-device)
              </li>
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Form Filling Masterclass
              </li>
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> NVC Document Verification
              </li>
            </ul>
            <button className="w-full rounded-lg bg-[var(--hcb-0d9488)] px-6 py-4 font-bold text-white shadow-lg transition-colors hover:bg-[var(--hcb-0f766e)]">
              Upgrade to Plus →
            </button>
          </div>

          <div className="rounded-xl border border-line bg-surface-raised p-8 text-center opacity-70 shadow-sm">
            <h3 className="mb-2 text-xl font-bold">Rahvana Pro</h3>
            <div className="my-4 text-[48px] font-bold text-subtle">
              $199 <span className="text-sm font-normal text-faint">Expert Assitance</span>
            </div>
            <ul className="my-8 space-y-3 text-left">
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Everything in Plus
              </li>
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Document Review by Experts
              </li>
              <li className="flex gap-2 text-sm">
                <span className="font-bold text-green-500">✓</span> Mock Interview Preparation
              </li>
            </ul>
            <button
              className="w-full cursor-not-allowed rounded-lg border border-line bg-surface-raised px-6 py-4 font-bold"
              disabled
            >
              In Beta
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function IR1JourneyDetail({
  isSignedIn,
  onToggleAuth,
  children,
}: {
  isSignedIn: boolean;
  onToggleAuth: () => void;
  onStart: () => void;
  children?: React.ReactNode;
}) {
  return (
    <section id="ir1-journey" className="block">
      <div className="w-full px-6 py-8 md:py-12">
        <div className="mx-auto mb-12 max-w-5xl">
          <h1 className="mb-4 text-5xl font-bold">IR-1/CR-1 Spouse Visa Journey</h1>
          <p className="mb-8 text-lg text-subtle">
            Comprehensive roadmap for bringing your spouse to the United States via consular
            processing at U.S. Embassy Islamabad, Pakistan.
          </p>

          {/* Stage Overview */}
          <div className="mb-12">
            <div className="mb-8 flex items-center gap-3">
              <div className="h-8 w-1 rounded-full bg-[var(--hcb-0d9488)]" />
              <h2 className="text-2xl font-bold tracking-tight text-strong">
                The 5 Stages of Your Journey
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  stage: "I",
                  title: "USCIS Petition",
                  time: "17-65 months",
                  icon: FileText,
                  color: "bg-blue-50 text-blue-600",
                },
                {
                  stage: "II",
                  title: "NVC Processing",
                  time: "4-9 months",
                  icon: Layout,
                  color: "bg-indigo-50 text-indigo-600",
                },
                {
                  stage: "III",
                  title: "Med + Interview",
                  time: "2-4 weeks",
                  icon: Users,
                  color: "bg-emerald-50 text-emerald-600",
                },
                {
                  stage: "IV",
                  title: "Visa & Travel",
                  time: "1-2 weeks",
                  icon: IdCard,
                  color: "bg-amber-50 text-amber-600",
                },
                {
                  stage: "V",
                  title: "U.S. Arrival",
                  time: "90 days",
                  icon: Plane,
                  color: "bg-rose-50 text-rose-600",
                },
              ].map(({ stage, title, time, icon: Icon, color }) => (
                <div key={stage} className="group relative">
                  <div className="flex h-full flex-col rounded-2xl border border-line bg-surface-raised p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[var(--hcl-0d9488)]/30 hover:shadow-md">
                    <div
                      className={`h-10 w-10 rounded-xl ${color} mb-4 flex items-center justify-center transition-transform group-hover:scale-110`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mb-1 text-[10px] font-bold tracking-widest text-faint uppercase">
                      Stage {stage}
                    </span>
                    <h4 className="mb-2 text-[15px] leading-tight font-bold text-strong">
                      {title}
                    </h4>
                    <div className="mt-auto flex items-center gap-1.5 pt-2 text-subtle">
                      <Loader2 className="animate-spin-slow h-3 w-3" />
                      <span className="text-[11px] font-medium">{time}</span>
                    </div>
                  </div>
                  {/* Connectivity Line for Desktop */}
                  {stage !== "V" && (
                    <div className="absolute top-1/2 left-[calc(100%+8px)] z-20 hidden h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center lg:flex">
                      <ArrowRight className="h-5 w-5 text-faint" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {!isSignedIn && (
            <div className="mb-8 rounded-2xl bg-[var(--hcb-faba20)] p-6 text-center text-[var(--hcf-7c2d12)] shadow-sm">
              <div className="mb-4 flex items-center justify-center gap-2">
                <span className="text-2xl" role="img" aria-label="lock">
                  🔒
                </span>
                <h4 className="text-2xl font-bold">Full Wizard Access</h4>
              </div>
              <p className="mx-auto mb-4 text-lg opacity-90">
                Sign in free to save your progress, mark steps complete, and use the document vault.
              </p>
              <button
                className="bg-primary/90 rounded-xl px-8 py-3 text-lg font-bold text-white shadow-lg transition-all hover:bg-[var(--hcb-0f766e)] active:scale-95"
                onClick={onToggleAuth}
                suppressHydrationWarning
              >
                Sign In Free
              </button>
            </div>
          )}
        </div>

        {children}
      </div>
    </section>
  );
}

"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Eye, EyeOff, ShieldCheck } from "lucide-react";
import securityQuestionsData from "../../../../data/portal-wallet-security-questions-questionnaire.json";
import { useToast } from "@/app/components/shared/ToastProvider";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import { useCandidate } from "@/app/context/CandidateContext";

type PortalType = "USCIS" | "NVC" | "COURIER";

const portalQuestionLimit: Record<PortalType, number> = {
  USCIS: 5,
  NVC: 0,
  COURIER: 3,
};

const normalizeSecurityAnswer = (answer: string) =>
  answer.trim().replace(/\s+/g, " ").toLowerCase();

interface SecurityQuestionField {
  question: string;
  answer: string;
}

interface CredentialFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  journeyId: string;
  portalType: PortalType;
  icon?: React.ReactNode;
  mode: "add" | "edit";
  initialData?: {
    id?: string;
    username: string;
    password: string;
    nvcCaseNumber?: string;
    nvcInvoiceId?: string;
    securityQuestions: { id?: string; question: string; answer: string }[];
  };
  onSubmit: (data: {
    portalType: PortalType;
    username?: string;
    password?: string;
    nvcCaseNumber?: string;
    nvcInvoiceId?: string;
    securityQuestions?: { question: string; answer: string }[];
  }) => void;
  isSubmitting: boolean;
}

const CredentialFormModal: React.FC<CredentialFormModalProps> = ({
  isOpen,
  onClose,
  journeyId,
  portalType,
  mode,
  initialData,
  onSubmit,
  isSubmitting,
  icon,
}) => {
  const questionLimit = portalQuestionLimit[portalType];

  const { showToast } = useToast();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [nvcCaseNumber, setNvcCaseNumber] = useState("");
  const [nvcInvoiceId, setNvcInvoiceId] = useState("");
  const [securityQuestions, setSecurityQuestions] = useState<SecurityQuestionField[]>(
    Array(questionLimit)
      .fill(null)
      .map(() => ({ question: "", answer: "" }))
  );

  const questionsKey = portalType === "COURIER" ? "COURIER" : portalType;
  const availableQuestions: string[] =
    (securityQuestionsData as Record<string, string[]>)[questionsKey] || [];

  useEffect(() => {
    let isMounted = true;

    if (isOpen) {
      document.body.style.overflow = "hidden";
      if (mode === "edit" && initialData) {
        setUsername(initialData.username || "");
        setPassword(initialData.password || "");
        setNvcCaseNumber(initialData.nvcCaseNumber || "");
        setNvcInvoiceId(initialData.nvcInvoiceId || "");
        const sq = initialData.securityQuestions || [];
        setSecurityQuestions(
          Array(questionLimit)
            .fill(null)
            .map((_, i) => ({
              question: sq[i]?.question || "",
              answer: sq[i]?.answer || "",
            }))
        );

        // Fetch decrypted values for editing
        const fetchDecryptedForEdit = async () => {
          try {
            const res = await fetch("/api/portal-wallet/reveal", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                credentialId: initialData?.id,
                journeyId,
                portalType,
                type: "full_edit",
              }),
            });
            const data = await res.json();
            if (isMounted && data) {
              if (data.password) setPassword(data.password);
              if (data.securityQuestions && data.securityQuestions.length > 0) {
                const sq = data.securityQuestions;
                setSecurityQuestions(
                  Array(questionLimit)
                    .fill(null)
                    .map((_, i) => ({
                      question: sq[i]?.question || "",
                      answer: sq[i]?.answer || "",
                    }))
                );
              }
            }
          } catch (err) {
            console.error("Failed to fetch decrypted values for edit:", err);
          }
        };

        fetchDecryptedForEdit();
      } else {
        setUsername("");
        setPassword("");
        setNvcCaseNumber("");
        setNvcInvoiceId("");
        setSecurityQuestions(
          Array(questionLimit)
            .fill(null)
            .map(() => ({ question: "", answer: "" }))
        );
      }
    }

    return () => {
      isMounted = false;
      document.body.style.overflow = "unset";
    };
  }, [isOpen, mode, initialData, portalType, questionLimit, journeyId]);

  const handleQuestionChange = (index: number, question: string) => {
    setSecurityQuestions((prev) => prev.map((sq, i) => (i === index ? { ...sq, question } : sq)));
  };

  const handleAnswerChange = (index: number, answer: string) => {
    setSecurityQuestions((prev) => prev.map((sq, i) => (i === index ? { ...sq, answer } : sq)));
  };

  const getFilteredQuestions = (currentIndex: number) => {
    const selectedOthers = securityQuestions
      .filter((_, i) => i !== currentIndex)
      .map((sq) => sq.question)
      .filter(Boolean);
    return availableQuestions.filter((q) => !selectedOthers.includes(q));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (portalType === "NVC") {
      const casePrefix = nvcCaseNumber.slice(0, 3);
      const invoicePrefix = nvcInvoiceId.slice(0, 5);

      if (!/^[A-Z]{3}/.test(casePrefix)) {
        showToast("NVC Case Number must start with 3 capital letters.", "error");
        return;
      }

      if (invoicePrefix !== "IVSCA") {
        showToast("Invoice ID must start with IVSCA.", "error");
        return;
      }

      onSubmit({
        portalType,
        nvcCaseNumber,
        nvcInvoiceId,
      });

      return;
    }

    const hasIncompleteQuestions = securityQuestions.some((sq) => !sq.question || !sq.answer);

    if (hasIncompleteQuestions) {
      showToast(`Please complete all ${questionLimit} security questions.`, "error");
      return;
    }

    const filledQuestions = securityQuestions.map((sq) => ({
      question: sq.question,
      answer: sq.answer.trim(),
    }));

    const normalizedAnswers = filledQuestions.map((sq) => normalizeSecurityAnswer(sq.answer));
    const hasDuplicateAnswers = new Set(normalizedAnswers).size !== normalizedAnswers.length;

    if (hasDuplicateAnswers) {
      showToast("Each security question answer must be unique.", "error");
      return;
    }

    onSubmit({
      portalType,
      username,
      password,
      securityQuestions: filledQuestions,
    });
  };

  const modalRef = useRef<HTMLDivElement>(null);

  let candidateCtx;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    candidateCtx = useCandidate();
  } catch {
    candidateCtx = undefined;
  }
  const activeCandidate = candidateCtx?.activeCandidate;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 md:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />

          <motion.div
            ref={modalRef}
            initial={{ scale: 0.96, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 20 }}
            transition={{ duration: 0.22 }}
            className="bg-card border-border relative flex max-h-[80vh] w-full max-w-[600px] flex-col overflow-hidden rounded-3xl border shadow-2xl"
          >
            <button
              onClick={onClose}
              type="button"
              className="bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground absolute top-4 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full transition-all"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            <div className="border-line bg-surface-raised border-b px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
              <div className="flex items-center gap-3 pr-10">
                <div className="border-brand/20 bg-brand-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-[var(--hcf-0d7377)]">
                  {icon}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base leading-tight font-bold text-[var(--text-strong)] sm:text-lg">
                      {mode === "add" ? "Add" : "Edit"} {portalType} Credentials
                    </h2>
                    {activeCandidate && (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold"
                        style={{
                          background:
                            "linear-gradient(135deg, var(--hcb-f0faf9), var(--hcb-e6f7f4))",
                          color: "var(--hcf-0d7377)",
                          border: "1px solid var(--hcl-b8dfe0)",
                        }}
                      >
                        {activeCandidate.fullName &&
                        activeCandidate.fullName !== activeCandidate.relation
                          ? activeCandidate.fullName
                          : activeCandidate.label || activeCandidate.relation}
                      </span>
                    )}
                  </div>
                  <p className="text-subtle mt-1 text-[12px]">
                    Encrypted and stored securely in your portal vault.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:space-y-4 sm:px-5">
                {portalType !== "NVC" && (
                  <>
                    {/* Username */}
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--hcf-0a1128)] uppercase">
                        Username / Email
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Enter your portal username or email"
                        className="h-10 w-full rounded-xl border border-[var(--hcl-e0f0f0)] bg-[var(--hcb-f8fafa)] px-3.5 text-[13px] text-[var(--hcf-0a1128)] transition-all placeholder:text-[#c0c7ce] focus:border-[#0d7377] focus:ring-2 focus:ring-[#0d7377]/10 focus:outline-none"
                      />
                    </div>

                    {/* Password */}
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--hcf-0a1128)] uppercase">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          required={mode === "add"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={"Enter your portal password"}
                          className="h-10 w-full rounded-xl border border-[var(--hcl-e0f0f0)] bg-[var(--hcb-f8fafa)] px-3.5 pr-11 text-[13px] text-[var(--hcf-0a1128)] transition-all placeholder:text-[#c0c7ce] focus:border-[#0d7377] focus:ring-2 focus:ring-[#0d7377]/10 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-faint)] transition-colors hover:text-[var(--hcf-0d7377)]"
                        >
                          {showPassword ? <Eye size={16} /> : <EyeOff size={16} />}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {portalType === "NVC" && (
                  <>
                    {/* Case Number */}
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--hcf-0a1128)] uppercase">
                        NVC Case Number
                      </label>
                      <input
                        type="text"
                        required
                        value={nvcCaseNumber}
                        pattern="[A-Z]{3}.*"
                        title="Must start with 3 uppercase letters"
                        onChange={(e) => {
                          const value = e.target.value.toUpperCase();
                          setNvcCaseNumber(value);
                        }}
                        placeholder="Enter NVC case number"
                        className="h-10 w-full rounded-xl border border-[var(--hcl-e0f0f0)] bg-[var(--hcb-f8fafa)] px-3.5 text-[13px] text-[var(--hcf-0a1128)] transition-all placeholder:text-[#c0c7ce] focus:border-[#0d7377] focus:ring-2 focus:ring-[#0d7377]/10 focus:outline-none"
                      />
                    </div>

                    {/* Invoice ID */}
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--hcf-0a1128)] uppercase">
                        Invoice ID Number
                      </label>
                      <input
                        type="text"
                        required
                        value={nvcInvoiceId}
                        pattern="IVSCA.*"
                        title="Must start with IVSCA"
                        onChange={(e) => {
                          const value = e.target.value.toUpperCase();
                          setNvcInvoiceId(value);
                        }}
                        placeholder="Enter invoice ID number"
                        className="h-10 w-full rounded-xl border border-[var(--hcl-e0f0f0)] bg-[var(--hcb-f8fafa)] px-3.5 text-[13px] text-[var(--hcf-0a1128)] transition-all placeholder:text-[#c0c7ce] focus:border-[#0d7377] focus:ring-2 focus:ring-[#0d7377]/10 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {/* Divider */}
                {portalType !== "NVC" && (
                  <div className="flex items-start justify-start gap-2.5">
                    <div className="h-px flex-1 bg-[var(--hcb-e0f0f0)]" />
                    <span className="text-[10px] font-semibold tracking-wider text-[var(--text-faint)] uppercase">
                      Security Questions
                    </span>
                    <div className="h-px flex-1 bg-[var(--hcb-e0f0f0)]" />
                  </div>
                )}

                {/* Security Questions */}
                {portalType !== "NVC" && (
                  <div className="space-y-2.5 sm:space-y-3">
                    {securityQuestions.map((sq, index) => (
                      <div
                        key={index}
                        className="space-y-2 rounded-xl border border-[var(--hcl-e0f0f0)] bg-[var(--hcb-f8fafa)] p-2.5 sm:p-3"
                      >
                        <label className="block text-[10px] font-semibold tracking-wide text-[var(--hcf-67737e)] uppercase">
                          Question {index + 1} <span className="text-danger">*</span>
                        </label>

                        <CustomDropdown
                          value={sq.question}
                          onChange={(val) => handleQuestionChange(index, val)}
                          options={getFilteredQuestions(index).map((question) => ({
                            value: question,
                            label: question,
                          }))}
                          placeholder="Select a security question"
                          className="w-full [&_button]:h-9 [&_button]:w-full [&_button]:min-w-0 [&_button]:text-[12px]"
                        />

                        <input
                          type="text"
                          value={sq.answer}
                          onChange={(e) => handleAnswerChange(index, e.target.value)}
                          placeholder="Your answer"
                          className="bg-surface-raised h-9 w-full rounded-lg border border-[var(--hcl-e0f0f0)] px-3 text-[12px] text-[var(--hcf-0a1128)] transition-all placeholder:text-[#c0c7ce] focus:border-[#0d7377] focus:ring-2 focus:ring-[#0d7377]/10 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-border bg-background border-t p-4 sm:p-5">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full cursor-pointer rounded-2xl bg-[#0d7377] py-3 text-[13px] font-semibold text-white shadow-md transition-all hover:bg-[#0a5f62] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting
                    ? "Saving..."
                    : mode === "add"
                      ? "Save Credentials"
                      : "Update Credentials"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CredentialFormModal;

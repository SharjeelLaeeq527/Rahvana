"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Eye,
  Download,
  AlertCircle,
  Navigation,
  Search,
  Building2,
  ExternalLink,
} from "lucide-react";
import { Loader } from "@/components/ui/spinner";
import { useToast } from "@/app/components/shared/ToastProvider";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";

// External Imports for PKM Locator
import { PKMCenter, pkmCenters } from "../../../police-verification/(data)/punjab-pkm-centers";
import { balochistanCenters } from "../../../police-verification/(data)/balochistan-pkm-centers";
import { E, msg } from "@/lib/errors";
import { kpkCenters } from "../../../police-verification/(data)/kpk-centers";
import { findNearestCenters, geocodeAddress } from "../../../police-verification/location-utils";
import Link from "next/link";

const relationOptions = [
  { value: "S/O", label: "S/O" },
  { value: "D/O", label: "D/O" },
  { value: "W/O", label: "W/O" },
];

const purposeOptions = [
  { value: "Study", label: "Study" },
  { value: "Immigration", label: "Immigration" },
  { value: "Foreign Employment", label: "Foreign Employment" },
];

const relationshipOptions = [
  { value: "Father", label: "Father" },
  { value: "Mother", label: "Mother" },
  { value: "Brother", label: "Brother" },
  { value: "Son", label: "Son" },
  { value: "Cousin", label: "Cousin" },
  { value: "Relative", label: "Relative" },
];

export interface FormData {
  fullName: string;
  relation: string;
  guardianName: string;
  cnic: string;
  address: string;
  purpose: string;
  email: string;
  phone: string;
  district: string;
}

export interface AuthorityFormData {
  fullName: string;
  relationType: string;
  relationName: string;
  cnic: string;
  authFullName: string;
  authRelationType: string;
  authRelationName: string;
  authCnic: string;
  authRelationship: string;
  authAddress: string;
  passportNo: string;
  abroadAddress: string;
  officeLocation: string;
  stayFrom: string;
  stayTo: string;
}

// ==========================================
// 1. STANDARD LETTER MODALS
// ==========================================

export function LetterModal({
  isOpen,
  onClose,
  onOpenPreview,
  formData,
  setFormData,
  province,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenPreview: () => void;
  formData: FormData;
  setFormData: React.Dispatch<React.SetStateAction<FormData>>;
  province: string;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { showToast } = useToast();

  const formatCNIC = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    let formatted = cleaned;
    if (cleaned.length > 5 && cleaned.length <= 12) {
      formatted = `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`;
    } else if (cleaned.length > 12) {
      formatted = `${cleaned.slice(0, 5)}-${cleaned.slice(5, 12)}-${cleaned.slice(12, 13)}`;
    }
    return formatted;
  };

  const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validatePhone = (phone: string) => /^\+?[0-9]*$/.test(phone);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    let newValue = value;
    let error = "";

    if (name === "cnic") {
      newValue = formatCNIC(value);
      if (newValue.replace(/-/g, "").length !== 13) error = "CNIC must be 13 digits";
    } else if (name === "phone") {
      if (!validatePhone(value)) return;
      newValue = value;
    } else if (name === "email") {
      if (value && !validateEmail(value)) error = "Invalid email format";
    }

    setFormData((prev) => ({ ...prev, [name]: newValue }));
    setErrors((prev) => ({ ...prev, [name]: error }));
  };

  const downloadPDF = async () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    try {
      const res = await fetch(`${apiUrl}/fill-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: "police_verification",
          data: { ...formData, province },
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Police_Verification_Letter_${formData.fullName.replace(/\s+/g, "_") || "unnamed"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("PDF generation failed:", error);
      showToast("Failed to generate PDF. Please try again.", "error");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface-raised w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-line max-h-[90vh] md:max-h-[95vh] p-0 gap-0">
        <div className="p-5 md:p-8 overflow-y-auto flex-1">
          <div className="flex items-center justify-between mb-3">
            <DialogTitle className="text-xl md:text-2xl font-bold text-strong">
              Create Purpose Letter
            </DialogTitle>
            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-surface-sunken rounded-full transition-colors bg-surface-sunken"
            >
              <X size={24} className="text-subtle" />
            </button>
          </div>

          <div className="pb-4 text-sm text-subtle">
            This letter is required to explain the reason for requesting a Police Verification
            Certificate.
          </div>

          <form className="space-y-4 text-left">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-subtle">Full Name</label>
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="Enter full name"
                  className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-subtle">Relation</label>
                <CustomDropdown
                  value={formData.relation}
                  onChange={(value) => setFormData((prev) => ({ ...prev, relation: value }))}
                  options={relationOptions}
                  placeholder="Select relation"
                  className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:rounded-xl [&_button]:bg-surface-raised [&_button]:p-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-subtle">
                Father/Guardian/Husband Name
              </label>
              <input
                type="text"
                name="guardianName"
                value={formData.guardianName}
                onChange={handleChange}
                placeholder="Enter guardian name"
                className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-subtle">
                CNIC Number{" "}
                {errors.cnic && <span className="text-danger text-xs ml-2">({errors.cnic})</span>}
              </label>
              <input
                type="text"
                name="cnic"
                value={formData.cnic}
                onChange={handleChange}
                placeholder="42101-1234567-1"
                maxLength={15}
                className={`w-full p-3 rounded-xl border outline-none transition-all ${errors.cnic ? "border-danger focus:ring-1 focus:ring-danger" : "border-line focus:border-primary"}`}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-subtle">
                Full Residential Address
              </label>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Enter your complete address"
                className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none transition-all min-h-[100px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-subtle">Purpose</label>
                <CustomDropdown
                  value={formData.purpose}
                  onChange={(value) => setFormData((prev) => ({ ...prev, purpose: value }))}
                  options={purposeOptions}
                  placeholder="Select purpose"
                  className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:rounded-xl [&_button]:bg-surface-raised [&_button]:p-3"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-subtle">District/Region</label>
                <input
                  type="text"
                  name="district"
                  value={formData.district}
                  onChange={handleChange}
                  placeholder="e.g. Karachi Central"
                  className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-subtle">
                  Email Address{" "}
                  {errors.email && (
                    <span className="text-danger text-xs ml-2">(Invalid format)</span>
                  )}
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter email"
                  className={`w-full p-3 rounded-xl border outline-none transition-all ${errors.email ? "border-danger focus:ring-1 focus:ring-danger" : "border-line focus:border-primary"}`}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-subtle">Phone Number</label>
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter phone number"
                  className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none transition-all"
                />
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row gap-3 md:gap-4">
              <button
                type="button"
                onClick={onOpenPreview}
                disabled={
                  Object.values(errors).some((e) => e !== "") ||
                  !formData.fullName ||
                  !formData.cnic
                }
                className="flex-1 py-3 md:py-4 bg-surface-sunken text-subtle font-bold rounded-2xl hover:bg-line transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Eye size={20} /> Preview
              </button>
              <button
                type="button"
                onClick={downloadPDF}
                disabled={
                  Object.values(errors).some((e) => e !== "") ||
                  !formData.fullName ||
                  !formData.cnic
                }
                className="flex-1 py-3 md:py-4 bg-primary text-primary-foreground font-bold rounded-2xl shadow-lg hover:shadow-primary/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download size={20} /> Download PDF
              </button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PreviewModal({
  isOpen,
  onClose,
  province,
  formData,
}: {
  isOpen: boolean;
  onClose: () => void;
  province: string;
  formData: FormData;
}) {
  const { showToast } = useToast();

  const downloadPDF = async () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    try {
      const res = await fetch(`${apiUrl}/fill-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: "police_verification",
          data: { ...formData, province },
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Police_Verification_Letter_${formData.fullName.replace(/\s+/g, "_") || "unnamed"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("PDF generation failed:", error);
      showToast("Failed to generate PDF. Please try again.", "error");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface-raised w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] md:max-h-[95vh] border border-line p-0 gap-0">
        <div className="p-4 md:p-6 border-b border-line flex flex-col sm:flex-row items-start sm:items-center justify-between bg-surface-raised sticky top-0 z-10 gap-4 sm:gap-0">
          <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
            <DialogTitle className="text-lg md:text-xl font-bold text-strong flex-1 sm:flex-none">
              Letter Preview
            </DialogTitle>
            <button
              type="button"
              onClick={downloadPDF}
              className="px-3 md:px-4 py-1.5 md:py-2 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm whitespace-nowrap"
            >
              <Download size={16} /> <span className="hidden xs:inline">Download</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 sm:static p-2 hover:bg-surface-sunken rounded-full transition-colors"
          >
            <X size={24} className="text-subtle" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-0 md:p-8 bg-surface-sunken flex justify-center">
          <div className="shadow-none md:shadow-lg w-full max-w-[210mm] bg-surface-raised">
            <LetterContent formData={formData} province={province} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LetterContent({ formData, province }: { formData: FormData; province: string }) {
  return (
    <div
      className="bg-surface-raised text-strong min-h-auto md:min-h-[297mm] p-6 md:p-12 lg:p-[20mm]"
      style={{
        fontFamily: "'Times New Roman', Times, serif",
        lineHeight: "1.6",
        textAlign: "left",
        margin: "0 auto",
        fontSize: "12pt",
        boxSizing: "border-box",
      }}
    >
      <div className="mb-6 md:mb-10 text-lg md:text-xl font-bold underline text-center">
        Application for Issuance of Police Character Certificate
      </div>
      <div style={{ fontWeight: "bold", marginBottom: "0.25rem" }}>To,</div>
      <div style={{ fontWeight: "bold" }}>The Senior Superintendent of Police (SSP)</div>
      <div style={{ marginBottom: "2rem" }}>
        {formData.district || "[District/Region]"}, {province}, Pakistan
      </div>
      <div style={{ fontWeight: "bold", marginBottom: "1rem" }}>
        Subject:{" "}
        <span style={{ textDecoration: "underline" }}>
          Application for Issuance of Police Character Certificate
        </span>
      </div>
      <div style={{ marginBottom: "1.5rem" }}>Respected Sir,</div>
      <div style={{ marginBottom: "1.5rem", textAlign: "justify" }}>
        I,{" "}
        <span style={{ fontWeight: "bold", textDecoration: "underline" }}>
          {formData.fullName || "[Full Name]"}
        </span>
        ,{" "}
        <span style={{ fontWeight: "bold", textDecoration: "underline" }}>{formData.relation}</span>{" "}
        <span style={{ fontWeight: "bold", textDecoration: "underline" }}>
          {formData.guardianName || "[Guardian Name]"}
        </span>
        , CNIC No.{" "}
        <span style={{ fontWeight: "bold", textDecoration: "underline" }}>
          {formData.cnic || "[CNIC Number]"}
        </span>
        , resident of{" "}
        <span style={{ fontWeight: "bold", textDecoration: "underline" }}>
          {formData.address || "[Full Residential Address]"}
        </span>
        , respectfully request the issuance of a Police Character Certificate in my favor.
      </div>
      <div style={{ marginBottom: "1.5rem", textAlign: "justify" }}>
        The certificate is required for{" "}
        <span style={{ fontWeight: "bold", textDecoration: "underline" }}>{formData.purpose}</span>{" "}
        purposes. I affirm that I have no criminal record, and the certificate is necessary for my
        overseas plans.
      </div>
      <div style={{ marginBottom: "2rem" }}>
        Kindly process my request at your earliest convenience. For any further information, you may
        contact me at:
      </div>
      <div style={{ marginBottom: "0.25rem" }}>
        <span style={{ fontWeight: "bold" }}>Email:</span> {formData.email || "[Email Address]"}
      </div>
      <div style={{ marginBottom: "2.5rem" }}>
        <span style={{ fontWeight: "bold" }}>Phone:</span> {formData.phone || "[Phone Number]"}
      </div>
      <div style={{ marginBottom: "2rem" }}>I shall remain grateful for your cooperation.</div>
      <div style={{ marginTop: "3rem" }}>
        <div style={{ fontWeight: "bold" }}>Sincerely,</div>
        <div style={{ marginTop: "1rem" }}>{formData.fullName || "[Full Name]"}</div>
        <div>CNIC: {formData.cnic || "[CNIC Number]"}</div>
        <div>Date: {new Date().toLocaleDateString()}</div>
      </div>
    </div>
  );
}

// ==========================================
// 2. AUTHORITY LETTER MODALS
// ==========================================

export function AuthorityLetterModal({
  isOpen,
  onClose,
  onOpenPreview,
  formData,
  setFormData,
  province,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenPreview: () => void;
  formData: AuthorityFormData;
  setFormData: React.Dispatch<React.SetStateAction<AuthorityFormData>>;
  province: string;
}) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { showToast } = useToast();

  const formatCNIC = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    let formatted = cleaned;
    if (cleaned.length > 5 && cleaned.length <= 12) {
      formatted = `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`;
    } else if (cleaned.length > 12) {
      formatted = `${cleaned.slice(0, 5)}-${cleaned.slice(5, 12)}-${cleaned.slice(12, 13)}`;
    }
    return formatted;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    let newValue = value;
    let error = "";
    if (name === "cnic" || name === "authCnic") {
      newValue = formatCNIC(value);
      if (newValue.replace(/-/g, "").length !== 13) error = "CNIC must be 13 digits";
    }
    setFormData((prev) => ({ ...prev, [name]: newValue }));
    setErrors((prev) => ({ ...prev, [name]: error }));
  };

  const downloadPDF = async () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    try {
      const res = await fetch(`${apiUrl}/fill-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: "authority_letter",
          data: { ...formData, province },
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Authority_Letter_${formData.fullName.replace(/\s+/g, "_") || "unnamed"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("PDF generation failed:", error);
      showToast("Failed to generate PDF. Please try again.", "error");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface-raised w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] md:max-h-[95vh] p-0 gap-0">
        <div className="p-5 md:p-8 overflow-y-auto bg-surface-raised flex-1">
          <div className="flex items-center justify-between mb-3">
            <DialogTitle className="text-xl md:text-2xl font-bold text-strong">
              Create Authority Letter
            </DialogTitle>
            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-primary/30 rounded-full transition-colors bg-surface-sunken"
            >
              <X size={24} className="text-subtle " />
            </button>
          </div>

          <div className="pb-4 text-sm text-subtle">
            This letter is required when a blood relative applies on applicant&apos;s behalf(if
            applicant is abroad).
          </div>

          <div className="pb-4 text-sm text-subtle">
            Note: The authority letter must be stamped by the relevant Embassy, otherwise it should
            be attested by two respectable persons who are known to the applicant.
          </div>

          <form className="space-y-6 text-left">
            <div className="space-y-4">
              <h3 className="font-bold text-primary border-b border-primary/10 pb-2">
                Applicant (Currently Abroad)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Full Name</label>
                  <input
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">CNIC</label>
                  <input
                    type="text"
                    name="cnic"
                    value={formData.cnic}
                    onChange={handleChange}
                    maxLength={15}
                    placeholder="XXXXX-XXXXXXX-X"
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Relation Type</label>
                  <CustomDropdown
                    value={formData.relationType}
                    onChange={(value) =>
                      setFormData((prev) => ({ ...prev, relationType: value }))
                    }
                    options={relationOptions}
                    placeholder="Select relation"
                    className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:rounded-xl [&_button]:bg-surface-raised [&_button]:p-3"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">
                    Father/Guardian Name
                  </label>
                  <input
                    type="text"
                    name="relationName"
                    value={formData.relationName}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Passport No</label>
                  <input
                    type="text"
                    name="passportNo"
                    value={formData.passportNo}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Address Abroad</label>
                  <input
                    type="text"
                    name="abroadAddress"
                    value={formData.abroadAddress}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Stay Duration From</label>
                  <input
                    type="date"
                    name="stayFrom"
                    value={formData.stayFrom}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Stay Duration To</label>
                  <input
                    type="date"
                    name="stayTo"
                    value={formData.stayTo}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-primary border-b border-primary/10 pb-2">
                Authorized Person (In Pakistan)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Full Name</label>
                  <input
                    type="text"
                    name="authFullName"
                    value={formData.authFullName}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">CNIC</label>
                  <input
                    type="text"
                    name="authCnic"
                    value={formData.authCnic}
                    onChange={handleChange}
                    maxLength={15}
                    placeholder="XXXXX-XXXXXXX-X"
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">Relation Type</label>
                  <CustomDropdown
                    value={formData.authRelationType}
                    onChange={(value) =>
                      setFormData((prev) => ({ ...prev, authRelationType: value }))
                    }
                    options={relationOptions}
                    placeholder="Select relation"
                    className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:rounded-xl [&_button]:bg-surface-raised [&_button]:p-3"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">
                    Father/Guardian Name
                  </label>
                  <input
                    type="text"
                    name="authRelationName"
                    value={formData.authRelationName}
                    onChange={handleChange}
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">
                    Relationship to Applicant
                  </label>
                  <CustomDropdown
                    value={formData.authRelationship}
                    onChange={(value) =>
                      setFormData((prev) => ({ ...prev, authRelationship: value }))
                    }
                    options={relationshipOptions}
                    placeholder="Select relationship"
                    className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:rounded-xl [&_button]:bg-surface-raised [&_button]:p-3"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-subtle">
                    Office Location (City)
                  </label>
                  <input
                    type="text"
                    name="officeLocation"
                    value={formData.officeLocation}
                    onChange={handleChange}
                    placeholder="e.g. Quetta"
                    className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-subtle">
                  Residential Address (In Pakistan)
                </label>
                <textarea
                  name="authAddress"
                  value={formData.authAddress}
                  onChange={handleChange}
                  className="w-full p-3 rounded-xl border border-line focus:border-primary outline-none min-h-[80px]"
                />
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row gap-3 md:gap-4">
              <button
                type="button"
                onClick={onOpenPreview}
                disabled={!formData.fullName || !formData.authFullName}
                className="flex-1 py-3 md:py-4 bg-surface-sunken text-strong font-bold rounded-2xl hover:bg-line transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Eye size={20} /> Preview
              </button>
              <button
                type="button"
                onClick={downloadPDF}
                disabled={!formData.fullName || !formData.authFullName}
                className="flex-1 py-3 md:py-4 bg-primary text-primary-foreground font-bold rounded-2xl shadow-lg hover:shadow-primary/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Download size={20} /> Download PDF
              </button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AuthorityLetterPreviewModal({
  isOpen,
  onClose,
  formData,
  province,
}: {
  isOpen: boolean;
  onClose: () => void;
  formData: AuthorityFormData;
  province: string;
}) {
  const { showToast } = useToast();

  const downloadPDF = async () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    try {
      const res = await fetch(`${apiUrl}/fill-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: "authority_letter",
          data: { ...formData, province },
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Authority_Letter_${formData.fullName.replace(/\s+/g, "_") || "unnamed"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("PDF generation failed:", error);
      showToast("Failed to generate PDF. Please try again.", "error");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface-raised w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] md:max-h-[95vh] p-0 gap-0 border border-line">
        <div className="p-4 md:p-6 border-b border-line flex flex-col sm:flex-row items-start sm:items-center justify-between bg-surface-raised sticky top-0 z-10 gap-4 sm:gap-0">
          <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
            <DialogTitle className="text-lg md:text-xl font-bold text-strong flex-1 sm:flex-none">
              Preview
            </DialogTitle>
            <button
              type="button"
              onClick={downloadPDF}
              className="px-3 md:px-4 py-1.5 md:py-2 bg-primary text-primary-foreground text-sm font-semibold rounded-lg flex items-center gap-2 whitespace-nowrap"
            >
              <Download size={16} /> <span className="hidden xs:inline">Download</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 sm:static p-2 hover:bg-surface-sunken rounded-full"
          >
            <X size={24} className="text-subtle" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-0 md:p-8 bg-surface-sunken flex justify-center">
          <div className="shadow-none md:shadow-lg w-full max-w-[210mm] bg-surface-raised p-6 md:p-12 lg:p-20 min-h-auto md:min-h-[297mm] font-serif transition-all">
            <AuthorityLetterContent formData={formData} province={province} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AuthorityLetterContent({
  formData,
  province,
}: {
  formData: AuthorityFormData;
  province: string;
}) {
  return (
    <div
      className="space-y-6 md:space-y-8 text-strong"
      style={{ fontSize: "12pt", lineHeight: "1.8" }}
    >
      <div className="text-right italic underline text-xs md:text-sm">
        Specimen Authority Letter
      </div>
      <div className="text-center font-bold text-lg md:text-xl underline uppercase tracking-wider">
        Authority Letter
      </div>
      <div className="space-y-3 md:space-y-4 pt-6 md:pt-10">
        <div>
          I, Mr./Mrs. <b>{formData.fullName || "________________________"}</b>
        </div>
        <div>
          {formData.relationType}, <b>{formData.relationName || "________________________"}</b>
        </div>
        <div>
          CNIC No. <b>{formData.cnic || "________________________"}</b>
        </div>
        <div className="">Hereby authorized my real {formData.authRelationship || "relative"}</div>
        <div>
          Mr./Mrs. <b>{formData.authFullName || "________________________"}</b>
        </div>
        <div>
          {formData.authRelationType || "S/O"},{" "}
          <b>{formData.authRelationName || "________________________"}</b>
        </div>
        <div>
          CNIC No. <b>{formData.authCnic || "________________________"}</b>
        </div>
        <div>
          Resident of <b>{formData.authAddress || "________________________"}</b>
        </div>
        <div className="">
          to process and signed my behalf and collect my Police Clearance Certificate from SSP
          Office, {formData.officeLocation || province || "Islamabad"}.
        </div>
      </div>
      <div className="pt-12 md:pt-20 space-y-2 w-full sm:w-1/2 ml-auto">
        <div>Signature ___________________________</div>
        <div>
          Name: <b>{formData.fullName || "________________________"}</b>
        </div>
        <div>
          Fathers Name <b>{formData.relationName || "________________________"}</b>
        </div>
        <div>
          Passport No. <b>{formData.passportNo || "________________________"}</b>
        </div>
        <div>
          Address in Abroad <b>{formData.abroadAddress || "________________________"}</b>
        </div>
        <div>
          Stay Duration:{" "}
          <b>
            {formData.stayFrom && formData.stayTo
              ? `${formData.stayFrom} to ${formData.stayTo}`
              : "________________________"}
          </b>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 3. SINDH APPLY NOW MODAL
// ==========================================

export function SindhApplyModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface-raised w-full max-w-lg rounded-3xl shadow-2xl p-6 md:p-8 flex flex-col items-center text-center max-h-[90vh] md:max-h-[95vh] overflow-y-auto gap-0 border border-line">
        <div className="w-16 h-16 md:w-20 md:h-20 bg-primary/10 rounded-full flex items-center justify-center mb-4 md:mb-6 flex-shrink-0">
          <Building2 className="text-primary w-8 h-8 md:w-10 md:h-10" />
        </div>
        <DialogTitle className="text-xl md:text-2xl font-bold text-strong mb-2">
          Apply Online
        </DialogTitle>
        <p className="text-subtle mb-6 md:mb-8 text-sm md:text-base leading-relaxed">
          We are directly providing you with this official service. By clicking <b>Apply Now</b>,
          you will be redirected to the comprehensive Police Verification form. Provide accurate
          information to proceed.
        </p>

        <div className="flex flex-col sm:flex-row w-full gap-3 md:gap-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 md:py-4 bg-surface-sunken text-default font-semibold rounded-2xl hover:bg-line transition-colors"
          >
            Cancel
          </button>
          <Link
            href="/police-verification/apply?province=Sindh"
            target="_blank"
            className="flex-1 py-3 md:py-4 bg-primary rounded-2xl shadow-lg hover:shadow-primary/20 transition-all flex items-center justify-center"
          >
            <button
              type="button"
              className="flex text-white font-semibold gap-2 bg-transparent border-0 outline-none"
            >
              Apply Now <ExternalLink size={18} />
            </button>
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ==========================================
// 4. PKM LOCATOR MODAL
// ==========================================

export function PKMLocatorModal({
  isOpen,
  onClose,
  province,
}: {
  isOpen: boolean;
  onClose: () => void;
  province: string;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [nearestCenters, setNearestCenters] = useState<(PKMCenter & { distance: number })[]>([]);
  const [error, setError] = useState<string | null>(null);

  const centersData =
    province === "Punjab"
      ? pkmCenters
      : province === "Balochistan"
        ? balochistanCenters
        : kpkCenters;

  const getBrowserLocation = () => {
    setLoading(true);
    setError(null);
    if (!navigator.geolocation) {
      setError(msg(E.TOOL_GEO_NOT_SUPPORTED));
      setLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setNearestCenters(findNearestCenters(latitude, longitude, centersData));
        setLoading(false);
      },
      () => {
        setError(msg(E.TOOL_GEO_NOT_SUPPORTED));
        setLoading(false);
      }
    );
  };

  const handleManualSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoading(true);
    setError(null);
    const location = await geocodeAddress(searchQuery, province);
    if (location) {
      setNearestCenters(findNearestCenters(location.lat, location.lng, centersData));
    } else {
      const fallbackLocation = await geocodeAddress(searchQuery, "");
      if (fallbackLocation) {
        setNearestCenters(
          findNearestCenters(fallbackLocation.lat, fallbackLocation.lng, centersData)
        );
      } else {
        setError(
          `Could not find "${searchQuery}" in ${province}. Please try entering a city name like "Peshawar" or "Multan".`
        );
      }
    }
    setLoading(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface-raised w-full max-w-3xl rounded-3xl shadow-2xl p-0 max-h-[90vh] md:max-h-[95vh] flex flex-col overflow-hidden gap-0 border border-line">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 md:top-6 md:right-6 p-2 bg-surface-sunken hover:bg-line rounded-full transition-colors z-10"
        >
          <X size={20} className="text-subtle" />
        </button>

        <div className="flex-1 overflow-y-auto p-5 md:p-8">
          <div className="mb-6 md:mb-8 pr-10">
            <DialogTitle className="text-xl md:text-2xl font-bold text-strong mb-2">
              Find Nearest PKM Center
            </DialogTitle>
            <p className="text-subtle text-sm md:text-base">
              Locate the closest Police Khidmat Markaz for your character certificate.
            </p>
          </div>

          <div className="space-y-5 md:space-y-6">
            <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
              <button
                type="button"
                onClick={getBrowserLocation}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 p-3 md:p-4 rounded-xl md:rounded-2xl bg-primary/5 text-primary text-sm md:text-base font-semibold hover:bg-primary/10 transition-all border border-primary/20"
              >
                {loading ? <Loader size="sm" /> : <Navigation className="w-4 h-4 md:w-5 md:h-5" />}{" "}
                Use My Location
              </button>
              <div className="flex-1">
                <form onSubmit={handleManualSearch} className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Or enter city/area"
                    className="w-full p-3 md:p-4 pr-12 rounded-xl md:rounded-2xl border border-line focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none transition-all text-sm md:text-base"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="absolute right-1.5 md:right-2 top-1.5 md:top-2 p-1.5 md:p-2 rounded-lg md:rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-all"
                  >
                    {loading ? <Loader size="sm" /> : <Search className="w-4 h-4 md:w-5 md:h-5" />}
                  </button>
                </form>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-4 rounded-xl bg-danger-soft text-danger text-sm">
                <AlertCircle size={18} />
                {error}
              </div>
            )}

            <AnimatePresence>
              {nearestCenters.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4 pt-4 border-t border-line max-h-[40vh] pr-2"
                >
                  <div className="flex items-center justify-between top-0 bg-surface-raised py-2">
                    <h4 className="font-bold text-strong">Nearest Centers</h4>
                    <button
                      type="button"
                      onClick={() => setNearestCenters([])}
                      className="text-faint hover:text-subtle"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <div className="grid gap-3">
                    {nearestCenters.map((center, index) => (
                      <div
                        key={index}
                        className="p-4 rounded-2xl bg-surface-sunken border border-line flex items-start gap-4 hover:border-primary/20 transition-all"
                      >
                        <div className="p-3 rounded-xl bg-surface-raised text-primary shadow-sm">
                          <Building2 size={20} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <h5 className="font-semibold text-strong text-sm md:text-base pr-2">
                              {center.name}
                            </h5>
                            <span className="text-[10px] md:text-xs font-bold text-primary bg-primary/5 px-2 py-1 rounded-full border border-primary/10 whitespace-nowrap">
                              ~{center.distance.toFixed(1)} km
                            </span>
                          </div>
                          <p className="text-xs md:text-sm text-subtle mt-1">{center.address}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

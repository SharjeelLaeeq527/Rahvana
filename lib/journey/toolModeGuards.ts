// lib/journey/toolModeGuards.ts
/**
 * A journey-scoped service (medical booking, PCC filing) may be re-opened only
 * until its booked date has passed. This keeps a journey to one active request
 * per service while still letting the user rebook after the date elapses.
 */
export type JourneyServiceRecord = {
  savedAt: string; // ISO timestamp when the request was created from the journey
  referenceDate?: string; // appointment / application date (YYYY-MM-DD) or ISO
  referenceId?: string; // appointmentId / policeVerificationId returned by the API
  /** Request lifecycle status (e.g. "requested", "received"). */
  status?: string;
  /** Booking city / filing district. */
  location?: string;
  /** Medical appointment time slot (e.g. "09:30 AM"). */
  timeSlot?: string;
  /** Date the PCC certificate was collected/marked received (YYYY-MM-DD). */
  receivedAt?: string;
};

// HELPER: Format date for display (YYYY-MM-DD to readable format)
function formatDate(dateString: string): string {
  try {
    const d = new Date(dateString + "T00:00:00Z"); // Treat as UTC midnight
    return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return dateString; // Fallback to original string if parsing fails
  }
}

// HELPER: Format datetime for display
function formatDateTime(dateTimeString: string): string {
  try {
    const d = new Date(dateTimeString);
    return d.toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return dateTimeString;
  }
}

/** True when an existing journey request is still "live" (date not yet passed). */
export function isJourneyRequestLocked(record?: JourneyServiceRecord | null): boolean {
  if (!record) return false;
  if (!record.referenceDate) return true; // no date known → stay locked until cleared
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(record.referenceDate);
  if (Number.isNaN(d.getTime())) return true;
  return d.getTime() >= today.getTime(); // date is today or in the future → locked
}

/** Number of months a collected Police Character Certificate stays legally valid. */
export const PCC_VALIDITY_MONTHS = 6;

/**
 * Re-request lock window after a PCC is received. Shorter than the certificate's
 * true validity ({@link PCC_VALIDITY_MONTHS}) so the journey unlocks a renewal two
 * months early — a safety margin so a fresh certificate is ready before the old one
 * actually expires.
 */
export const PCC_LOCK_MONTHS = 4;

/**
 * PCC re-request lock. A journey keeps one active PCC application at a time:
 * - while the certificate is still pending (`status !== "received"`) it stays locked;
 * - once received, it stays locked for {@link PCC_LOCK_MONTHS} months from the
 *   received date (a 4-month margin inside the 6-month validity window), then
 *   unlocks for a fresh application.
 */
export function isPccRequestLocked(record?: JourneyServiceRecord | null): boolean {
  if (!record) return false;
  if (record.status !== "received") return true; // application in progress → one active request
  const base = record.receivedAt || record.referenceDate;
  if (!base) return true; // received but no date known → stay locked
  const received = new Date(base);
  if (Number.isNaN(received.getTime())) return true;
  const expiry = new Date(received);
  expiry.setMonth(expiry.getMonth() + PCC_LOCK_MONTHS);
  return expiry.getTime() > Date.now();
}

/** ISO date (YYYY-MM-DD) on which a received PCC expires, or undefined if unknown. */
export function pccExpiryDate(record?: JourneyServiceRecord | null): string | undefined {
  if (!record || record.status !== "received") return undefined;
  const base = record.receivedAt || record.referenceDate;
  if (!base) return undefined;
  const received = new Date(base);
  if (Number.isNaN(received.getTime())) return undefined;
  const expiry = new Date(received);
  expiry.setMonth(expiry.getMonth() + PCC_VALIDITY_MONTHS);
  return expiry.toISOString().slice(0, 10);
}

/**
 * ISO date (YYYY-MM-DD) on which a received PCC unlocks a renewal — earlier than the
 * true expiry by design (the {@link PCC_LOCK_MONTHS} margin). Undefined if unknown.
 */
export function pccRenewalDate(record?: JourneyServiceRecord | null): string | undefined {
  if (!record || record.status !== "received") return undefined;
  const base = record.receivedAt || record.referenceDate;
  if (!base) return undefined;
  const received = new Date(base);
  if (Number.isNaN(received.getTime())) return undefined;
  const unlock = new Date(received);
  unlock.setMonth(unlock.getMonth() + PCC_LOCK_MONTHS);
  return unlock.toISOString().slice(0, 10);
}

/**
 * Consultation re-request lock. Unlike Medical (date-only, midnight comparison) a
 * consultation slot is a full ISO datetime — with the midnight rule a session that
 * ended at 10:00 would still block rebooking until 23:59. Cancelled / rejected
 * sessions never lock.
 */
export function isConsultationRequestLocked(record?: JourneyServiceRecord | null): boolean {
  if (!record) return false;
  if (
    record.status === "canceled" ||
    record.status === "cancelled" ||
    record.status === "rejected"
  ) {
    return false;
  }
  if (!record.referenceDate) return true; // no slot known → stay locked until cleared
  return new Date(record.referenceDate).getTime() >= Date.now(); // full timestamp compare
}

/**
 * For F-4 journeys: determines if an applicant can submit a new medical or PCC request.
 * Each applicant has independent locking; one applicant's locked request does not affect another.
 *
 * @param records Array of existing requests for this applicant from the service
 * @param serviceType "medical" | "pcc" | "consultation"
 * @returns true if the applicant has an active/locked request and cannot submit a new one
 */
export function isApplicantF4RequestLocked(
  records: JourneyServiceRecord[] | null | undefined,
  serviceType: "medical" | "pcc"
): boolean {
  if (!records || records.length === 0) return false;

  // Find the most recent request (active requests are prioritized)
  const latestRecord = records[0]; // Assuming records are sorted by date, most recent first

  if (serviceType === "medical") {
    return isJourneyRequestLocked(latestRecord); // Uses existing logic: Locked until date passes
  } else if (serviceType === "pcc") {
    return isPccRequestLocked(latestRecord); // Uses existing logic: Locked until received + 4 months
  }

  return false; // Default to unlocked for other service types
}

/**
 * For F-4 journeys: returns a human-readable explanation of when an applicant's request will unlock.
 *
 * @param record The active request record
 * @param serviceType "medical" | "pcc" | "consultation"
 * @returns String describing when the applicant can submit a new request, or null if unknown
 */
export function getApplicantF4RequestLockExplanation(
  record: JourneyServiceRecord | null | undefined,
  serviceType: "medical" | "pcc"
): string | null {
  if (!record) return null;

  if (serviceType === "medical") {
    if (!record.referenceDate) return "Waiting for appointment detailes to load...";
    return `You can submit another medical appointment request after ${formatDate(record.referenceDate)}.`;
  } else if (serviceType === "pcc") {
    if (record.status !== "received") {
      return "Your PCC application is in progress. You can submit another request once it's received and processed.";
    }
    const renewalDate = pccRenewalDate(record);
    if (!renewalDate) return "PCC received; renewal date unknown.";
    return `You can submit a renewal PCC request on or after ${renewalDate}`;
  } else if (serviceType === "consultation") {
    if (!record.referenceDate) return "Waiting for consultation details to load...";
    return `You can book another consultation after ${formatDateTime(record.referenceDate)}`;
  }

  return null;
}

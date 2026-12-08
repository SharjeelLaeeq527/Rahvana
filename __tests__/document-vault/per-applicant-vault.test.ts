import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import {
  doesUploadedDocMatchApplicant,
  filterVaultDefinitionsForApplicant,
  isVaultDefinitionCaseShared,
} from "@/lib/document-vault/personalization-engine";
import type { UploadedDocument } from "@/lib/document-vault/types";
import type { JourneyApplicant } from "@/types/applicant";

describe("F-4 per-applicant Document Vault personalization & matching", () => {
  const fixedNow = new Date("2026-12-01T00:00:00Z");

  const principal: JourneyApplicant = {
    id: "principal",
    relation: "Principal",
    fullName: "Ahmed Khan",
    dateOfBirth: "1986-04-10",
    status: "active",
    removed: false,
  };

  const spouse: JourneyApplicant = {
    id: "drv-spouse",
    relation: "Spouse",
    fullName: "Sara Khan",
    dateOfBirth: "1990-08-15",
    status: "active",
    removed: false,
  };

  const youngChild: JourneyApplicant = {
    id: "drv-child-10",
    relation: "Child",
    fullName: "Zain Khan",
    dateOfBirth: "2016-05-01",
    status: "active",
    removed: false,
  };

  it("filters Nikah Nama to Spouse only and hides Police Certificate for under-16 children", () => {
    const f4CivilAndPolice = ALL_DOCUMENTS.filter((d) =>
      [
        "passport-beneficiary",
        "birth-cert-beneficiary",
        "nikah-nama",
        "police-certificate-pakistan",
        "birth-cert-petitioner",
      ].includes(d.id)
    );

    const principalDocs = filterVaultDefinitionsForApplicant(f4CivilAndPolice, principal, {
      now: fixedNow,
    }).map((d) => d.id);
    const spouseDocs = filterVaultDefinitionsForApplicant(f4CivilAndPolice, spouse, {
      now: fixedNow,
    }).map((d) => d.id);
    const childDocs = filterVaultDefinitionsForApplicant(f4CivilAndPolice, youngChild, {
      now: fixedNow,
    }).map((d) => d.id);

    expect(principalDocs).not.toContain("nikah-nama");
    expect(principalDocs).toContain("police-certificate-pakistan");
    expect(principalDocs).toContain("birth-cert-petitioner");

    expect(spouseDocs).toContain("nikah-nama");
    expect(spouseDocs).toContain("police-certificate-pakistan");

    expect(childDocs).not.toContain("nikah-nama");
    expect(childDocs).not.toContain("police-certificate-pakistan");
    expect(childDocs).toContain("passport-beneficiary");
    expect(childDocs).toContain("birth-cert-beneficiary");
  });

  it("isolates per-applicant uploads while keeping case-shared and legacy principal uploads matched", () => {
    const passportDef = ALL_DOCUMENTS.find((d) => d.id === "passport-beneficiary");
    const petBirthDef = ALL_DOCUMENTS.find((d) => d.id === "birth-cert-petitioner");
    expect(passportDef).toBeDefined();
    expect(petBirthDef).toBeDefined();
    expect(isVaultDefinitionCaseShared(passportDef!)).toBe(false);
    expect(isVaultDefinitionCaseShared(petBirthDef!)).toBe(true);

    const makeUpload = (documentDefId: string, applicantId: string | null): UploadedDocument => ({
      id: `doc-${documentDefId}-${applicantId || "null"}`,
      userId: "user-1",
      documentDefId,
      originalFilename: "file.pdf",
      standardizedFilename: "file.pdf",
      fileSize: 1000,
      mimeType: "application/pdf",
      storagePath: "user-1/doc/file.pdf",
      hasCompressedVersion: false,
      uploadedAt: new Date("2026-12-01T00:00:00Z"),
      uploadedBy: "BENEFICIARY",
      version: 1,
      isExpired: false,
      isRead: false,
      status: "UPLOADED",
      applicantId,
    });

    const principalPassport = makeUpload("passport-beneficiary", "principal");
    const spousePassport = makeUpload("passport-beneficiary", "drv-spouse");
    const legacyPassport = makeUpload("passport-beneficiary", null);
    const sharedPetBirth = makeUpload("birth-cert-petitioner", null);

    expect(doesUploadedDocMatchApplicant(principalPassport, passportDef, "principal")).toBe(true);
    expect(doesUploadedDocMatchApplicant(principalPassport, passportDef, "drv-spouse")).toBe(false);
    expect(doesUploadedDocMatchApplicant(spousePassport, passportDef, "drv-spouse")).toBe(true);
    expect(doesUploadedDocMatchApplicant(legacyPassport, passportDef, "principal")).toBe(true);
    expect(doesUploadedDocMatchApplicant(legacyPassport, passportDef, "drv-spouse")).toBe(false);

    // Case-shared documents match every applicant filter
    expect(doesUploadedDocMatchApplicant(sharedPetBirth, petBirthDef, "principal")).toBe(true);
    expect(doesUploadedDocMatchApplicant(sharedPetBirth, petBirthDef, "drv-spouse")).toBe(true);
  });
});

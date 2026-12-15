/**
 * Tests for featureAccessEvaluator
 */

import {
  evaluateFeatureAccess,
  evaluateMultipleFeatures,
} from "@/lib/journey/featureAccessEvaluator";

describe("featureAccessEvaluator", () => {
  describe("evaluateFeatureAccess", () => {
    describe("action_221g feature", () => {
      it("locks action_221g for free tier users", () => {
        const result = evaluateFeatureAccess("action_221g", "free", {});
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("plan_locked");
        expect(result.message).toContain("Executive");
      });

      it("locks action_221g for basic tier users", () => {
        const result = evaluateFeatureAccess("action_221g", "basic", {});
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("plan_locked");
      });

      it("locks action_221g for premium tier users", () => {
        const result = evaluateFeatureAccess("action_221g", "premium", {});
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("plan_locked");
      });

      it("locks action_221g for executive users without interview outcome", () => {
        const result = evaluateFeatureAccess("action_221g", "executive", {});
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("progress_locked");
        expect(result.message).toContain("interview outcome");
      });

      it("locks action_221g for executive users with wrong interview outcome", () => {
        const result = evaluateFeatureAccess("action_221g", "executive", {
          interviewOutcome: "denied",
        });
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("progress_locked");
      });

      it("unlocks action_221g for executive users with 221g interview outcome", () => {
        const result = evaluateFeatureAccess("action_221g", "executive", {
          interviewOutcome: "221g",
        });
        expect(result.accessible).toBe(true);
        expect(result.reason).toBeNull();
        expect(result.message).toBeUndefined();
      });
    });

    describe("medical_booking feature", () => {
      it("locks medical_booking for executive users without dqDate", () => {
        const result = evaluateFeatureAccess("medical_booking", "executive", {});
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("progress_locked");
        expect(result.message).toContain("Documentarily Qualified");
      });

      it("unlocks medical_booking when dqDate is set", () => {
        const result = evaluateFeatureAccess("medical_booking", "executive", {
          dqDate: "2026-08-02",
        });
        expect(result.accessible).toBe(true);
        expect(result.reason).toBeNull();
      });

      it("ignores empty dqDate values", () => {
        const result = evaluateFeatureAccess("medical_booking", "executive", {
          dqDate: "",
        });
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("progress_locked");
      });

      it("locks medical_booking for non-executive users even with dqDate", () => {
        const result = evaluateFeatureAccess("medical_booking", "premium", {
          dqDate: "2026-08-02",
        });
        expect(result.accessible).toBe(false);
        expect(result.reason).toBe("plan_locked");
      });
    });

    describe("pcc_filing feature", () => {
      it("unlocks pcc_filing when dqDate is set for executive", () => {
        const result = evaluateFeatureAccess("pcc_filing", "executive", {
          dqDate: "2026-08-02",
        });
        expect(result.accessible).toBe(true);
        expect(result.reason).toBeNull();
      });
    });

    it("allows medical and PCC with a recorded dqDate when interview outcome is approved", () => {
      const caseData = {
        interviewOutcome: "approved",
        dqDate: "2026-08-02",
      };

      expect(
        evaluateFeatureAccess("medical_booking", "executive", caseData).accessible
      ).toBe(true);
      expect(
        evaluateFeatureAccess("pcc_filing", "executive", caseData).accessible
      ).toBe(true);
      expect(
        evaluateFeatureAccess("action_221g", "executive", caseData).accessible
      ).toBe(false);
    });

    describe("unregistered features", () => {
      it("allows access to unregistered features by default", () => {
        const result = evaluateFeatureAccess("unknown_feature", "free", {});
        expect(result.accessible).toBe(true);
        expect(result.reason).toBeNull();
      });
    });

    describe("tier hierarchy", () => {
      it("respects tier hierarchy: free < basic < premium < executive", () => {
        // executive can use executive feature
        expect(
          evaluateFeatureAccess("221g", "executive", { interviewOutcome: "221g" }).accessible
        ).toBe(true);

        // premium cannot
        expect(
          evaluateFeatureAccess("221g", "premium", { interviewOutcome: "221g" }).accessible
        ).toBe(false);

        // basic cannot
        expect(
          evaluateFeatureAccess("221g", "basic", { interviewOutcome: "221g" }).accessible
        ).toBe(false);

        // free cannot
        expect(
          evaluateFeatureAccess("221g", "free", { interviewOutcome: "221g" }).accessible
        ).toBe(false);
      });
    });
  });

  describe("evaluateMultipleFeatures", () => {
    it("evaluates multiple features at once", () => {
      const results = evaluateMultipleFeatures(
        ["action_221g", "medical_booking", "unknown_feature"],
        "executive",
        {
          interviewOutcome: "221g",
          dqDate: "2026-08-02",
        }
      );

      expect(results["action_221g"].accessible).toBe(true);
      expect(results["medical_booking"].accessible).toBe(true);
      expect(results["unknown_feature"].accessible).toBe(true);
    });

    it("returns correct lock reasons for each feature", () => {
      const results = evaluateMultipleFeatures(
        ["action_221g", "medical_booking"],
        "basic",
        {}
      );

      expect(results["action_221g"].reason).toBe("plan_locked");
      expect(results["medical_booking"].reason).toBe("plan_locked");
    });

    it("distinguishes between plan locks and progress locks", () => {
      const results = evaluateMultipleFeatures(
        ["action_221g", "medical_booking"],
        "executive",
        {
          dqDate: "2026-08-02", // medical_booking accessible with dqDate
          // but no interviewOutcome for action_221g
        }
      );

      expect(results["action_221g"].reason).toBe("progress_locked");
      expect(results["medical_booking"].reason).toBeNull();
      expect(results["medical_booking"].accessible).toBe(true);
    });
  });

  describe("edge cases", () => {
    it("handles null/undefined case data", () => {
      const result = evaluateFeatureAccess("221g", "executive", undefined);
      expect(result.accessible).toBe(false);
      expect(result.reason).toBe("progress_locked");
    });

    it("handles null values in case data", () => {
      const result = evaluateFeatureAccess("221g", "executive", {
        interviewOutcome: null,
      });
      expect(result.accessible).toBe(false);
      expect(result.reason).toBe("progress_locked");
    });

    it("treats undefined case data values as missing", () => {
      const result = evaluateFeatureAccess("medical_service", "executive", {
        dqDate: undefined,
      });
      expect(result.accessible).toBe(false);
      expect(result.reason).toBe("progress_locked");
    });
  });
});

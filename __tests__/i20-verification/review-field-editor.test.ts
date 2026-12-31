import { valueFromEditor } from "@/components/tools/I20DocumentVerificationTool";

describe("I-20 review field editor values", () => {
  it("preserves structured amount and date values when edits are unchanged", () => {
    const amount = { raw: "$40,000", value: 40000, currency: "USD" };
    const date = { raw: "August 24 2026", iso: "2026-08-24" };

    expect(valueFromEditor({ ...amount }, amount, "financials.estimatedCostsTotal")).toEqual(
      amount
    );
    expect(valueFromEditor({ ...date }, date, "program.startOfClasses")).toEqual(date);
  });

  it("saves changed structured numeric and date values without stringifying objects", () => {
    const amount = { raw: "$40,000", value: 40000, currency: "USD" };
    const date = { raw: "August 24 2026", iso: "2026-08-24" };

    expect(valueFromEditor("41000", amount, "financials.estimatedCostsTotal")).toEqual({
      raw: "41000",
      value: 41000,
      currency: "USD",
    });
    expect(valueFromEditor("2026-08-25", date, "program.startOfClasses")).toEqual({
      raw: "2026-08-25",
      iso: "2026-08-25",
      normalized: "2026-08-25",
    });
  });

  it("keeps only the arrival contact name and office", () => {
    expect(
      valueFromEditor(
        {
          contactName: "Taylor Lee",
          office: "International Student Office",
          email: "taylor@example.com",
          phone: "555-0100",
          arrivalInstructions: "Call on arrival",
        },
        {},
        "schoolContactUponArrival"
      )
    ).toEqual({
      contactName: "Taylor Lee",
      office: "International Student Office",
    });
  });
});

import { usdAmountFromFunding } from "@/lib/currency/twelveData";

describe("funding currency handling", () => {
  it("uses a USD amount directly", () => {
    expect(usdAmountFromFunding({ amount: 5000, currency: "USD" })).toBe(5000);
  });

  it("requires a converted USD amount for PKR", () => {
    expect(usdAmountFromFunding({ amount: 1400000, currency: "PKR" })).toBeNull();
    expect(
      usdAmountFromFunding({
        amount: 1400000,
        currency: "PKR",
        convertedAmountUsd: 5000,
      }),
    ).toBe(5000);
  });
});

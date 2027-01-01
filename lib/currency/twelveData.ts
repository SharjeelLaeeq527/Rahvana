/**
 * Currency conversion utilities using TwelveData API
 * Handles USD/PKR real-time exchange rates
 */

export interface ExchangeRateResponse {
  convertedAmountUsd: number;
  exchangeRatePkrPerUsd: number;
  effectiveAt: string;
  exchangeProvider: "twelvedata";
}

export interface CurrencyAmount {
  amount: number;
  currency: "USD" | "PKR";
  convertedAmountUsd?: number;
  exchangeRatePkrPerUsd?: number;
  exchangeEffectiveAt?: string;
  exchangeProvider?: string;
}

/**
 * Fetch live USD/PKR exchange rate from TwelveData API
 * @param pkrAmount - Amount in PKR to convert
 * @returns Conversion result with USD amount and exchange rate
 * @throws Error if API call fails or amount is invalid
 */
export async function convertPkrToUsd(pkrAmount: number): Promise<ExchangeRateResponse> {
  if (!Number.isFinite(pkrAmount) || pkrAmount <= 0) {
    throw new Error("INVALID_AMOUNT");
  }

  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }

  try {
    const response = await fetch(
      `https://api.twelvedata.com/price?symbol=USD/PKR&apikey=${apiKey}`,
      { 
        cache: "no-store",
        // Add a reasonable timeout
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      throw new Error(`API_ERROR_${response.status}`);
    }

    const data = await response.json() as Record<string, unknown>;

    // Extract price from API response
    // TwelveData returns: { symbol: "USD/PKR", price: "277.50" }
    const price = data.price;
    if (typeof price !== "string") {
      throw new Error("INVALID_API_RESPONSE");
    }

    const exchangeRate = parseFloat(price);
    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      throw new Error("INVALID_EXCHANGE_RATE");
    }

    const convertedAmountUsd = pkrAmount / exchangeRate;

    return {
      convertedAmountUsd: Math.round(convertedAmountUsd * 100) / 100, // Round to 2 decimals
      exchangeRatePkrPerUsd: Math.round(exchangeRate * 100) / 100,
      effectiveAt: new Date().toISOString(),
      exchangeProvider: "twelvedata",
    };
  } catch (error) {
    if (error instanceof Error) {
      // Re-throw known errors
      if (error.message.startsWith("INVALID_") || error.message.startsWith("API_") || error.message === "MISSING_API_KEY") {
        throw error;
      }
      // Wrap unexpected errors
      throw new Error(`CONVERSION_FAILED: ${error.message}`);
    }
    throw new Error("CONVERSION_FAILED");
  }
}

/**
 * Get USD amount from funding information
 * If currency is USD, return amount directly
 * If currency is PKR, require a pre-converted USD amount
 */
export function usdAmountFromFunding(funding: {
  amount: number;
  currency: "USD" | "PKR";
  convertedAmountUsd?: number;
}): number | null {
  if (funding.currency === "USD") {
    return funding.amount;
  }

  // For PKR, we need a pre-converted USD amount
  if (funding.currency === "PKR" && typeof funding.convertedAmountUsd === "number") {
    return funding.convertedAmountUsd;
  }

  return null;
}

/**
 * Format currency amount for display
 */
export function formatCurrencyAmount(
  amount: number,
  currency: "USD" | "PKR" = "USD"
): string {
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return formatter.format(amount);
}

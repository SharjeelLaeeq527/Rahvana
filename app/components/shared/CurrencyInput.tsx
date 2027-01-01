"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRightLeft,
  Banknote,
  Check,
  ChevronDown,
  DollarSign,
  Loader2,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

interface CurrencyInputProps {
  value: number | null;
  currency: "USD" | "PKR";
  onAmountChange: (amount: number | null) => void;
  onCurrencyChange: (currency: "USD" | "PKR") => void;
  onConvertedAmount?: (usdAmount: number | null) => void;
  disabled?: boolean;
  error?: string;
  label?: string;
  showConversionInfo?: boolean;
}

interface ConversionResult {
  convertedAmountUsd: number;
  exchangeRatePkrPerUsd: number;
  effectiveAt: string;
}

const CURRENCIES = [
  {
    code: "USD" as const,
    name: "US Dollar",
    symbol: "$",
    icon: DollarSign,
  },
  {
    code: "PKR" as const,
    name: "Pakistani Rupee",
    symbol: "Rs",
    icon: Banknote,
  },
];

export const CurrencyInput = ({
  value,
  currency,
  onAmountChange,
  onCurrencyChange,
  onConvertedAmount,
  disabled = false,
  error,
  label,
  showConversionInfo = true,
}: CurrencyInputProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [conversionError, setConversionError] = useState(false);
  const [conversion, setConversion] = useState<ConversionResult | null>(null);
  const [lastFetchedValue, setLastFetchedValue] = useState<number | null>(null);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const selectedCurrency = CURRENCIES.find((item) => item.code === currency)!;

  const hasValue = value !== null && value > 0;

  // Close the custom currency menu when clicking outside.
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Cancel previous requests when the amount or currency changes.
  useEffect(() => {
    requestRef.current?.abort();

    // Reset conversion when currency changes or value is cleared
    if (currency !== "PKR" || !value || value <= 0) {
      setConversion(null);
      setConversionError(false);
      setIsLoading(false);
      setLastFetchedValue(null);
      onConvertedAmount?.(null);
      return;
    }

    // Don't refetch if we already have conversion for this exact value
    if (lastFetchedValue === value && conversion) {
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;

    // Start loading immediately
    setIsLoading(true);
    setConversionError(false);

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/currency/convert?amount=${encodeURIComponent(value.toString())}`,
          {
            method: "GET",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error("Conversion request failed");
        }

        const data = (await response.json()) as ConversionResult;

        if (
          !Number.isFinite(data.convertedAmountUsd) ||
          !Number.isFinite(data.exchangeRatePkrPerUsd) ||
          !data.effectiveAt
        ) {
          throw new Error("Invalid conversion response");
        }

        if (!controller.signal.aborted) {
          setConversion(data);
          setConversionError(false);
          setLastFetchedValue(value);
          setIsLoading(false);
          onConvertedAmount?.(data.convertedAmountUsd);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        if (!controller.signal.aborted) {
          setConversionError(true);
          setIsLoading(false);
          setLastFetchedValue(null);
          onConvertedAmount?.(null);
        }
      }
    }, 500);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [currency, value, onConvertedAmount, lastFetchedValue, conversion]);

  const handleApplyUsdConversion = () => {
    if (!conversion || disabled) return;
  
    const convertedUsd = Number(
      conversion.convertedAmountUsd.toFixed(2)
    );
  
    // Switch currency to USD.
    onCurrencyChange("USD");
  
    // Populate the input with the converted amount.
    onAmountChange(convertedUsd);
  
    // Clear the separate converted amount.
    onConvertedAmount?.(null);
  
    // Clear the old PKR conversion display.
    setConversion(null);
    setConversionError(false);
    setLastFetchedValue(null);
  };

  const handleAmountChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const entered = event.target.value;

    // Allow an empty value while typing.
    if (entered === "") {
      onAmountChange(null);
      return;
    }

    // Allow only valid decimal amounts.
    if (!/^\d*\.?\d{0,2}$/.test(entered)) {
      return;
    }

    const amount = Number(entered);

    if (Number.isFinite(amount) && amount >= 0) {
      onAmountChange(amount);
    }
  };

  const handleCurrencySelect = (newCurrency: "USD" | "PKR") => {
    if (newCurrency === currency) {
      setIsOpen(false);
      return;
    }

    onCurrencyChange(newCurrency);
onConvertedAmount?.(null);

    setConversion(null);
    setConversionError(false);
    setIsOpen(false);
  };

  const formattedAmount = (amount: number) =>
    amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  return (
    <div className="w-full space-y-2.5" ref={wrapperRef}>
      {label && <label className="text-tool-ink block text-sm font-semibold">{label}</label>}

      {/* Unified currency + amount field */}
      <div
        className={`bg-tool-card relative flex min-h-[62px] items-center rounded-2xl border transition-all duration-200 ${
          error
            ? "border-red-400 ring-4 ring-red-500/10"
            : "border-tool-line hover:border-tool-line/80"
        } ${
          disabled
            ? "cursor-not-allowed opacity-50"
            : "focus-within:border-[var(--tool-accent)] focus-within:ring-4 focus-within:ring-[var(--tool-accent)]/10"
        } `}
      >
        {/* Custom currency selector */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`Selected currency: ${selectedCurrency.name}`}
          className="hover:bg-tool-card-sunken flex h-full min-w-[112px] items-center gap-2.5 rounded-l-2xl px-4 py-3 text-left transition-colors disabled:cursor-not-allowed"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--tool-accent)]/10 text-[var(--tool-accent)]">
            <selectedCurrency.icon size={17} strokeWidth={2.2} />
          </span>

          <span className="flex flex-col">
            <span className="text-tool-ink text-sm font-bold">{currency}</span>
            <span className="text-tool-muted text-[10px]">Currency</span>
          </span>

          <ChevronDown
            size={15}
            className={`text-tool-muted ml-auto transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>

        {/* Vertical divider */}
        <div className="bg-tool-line h-9 w-px shrink-0" />

        {/* Amount entry */}
        <div className="flex min-w-0 flex-1 items-center px-4">
          <span className="text-tool-muted mr-2 text-lg font-semibold">
            {selectedCurrency.symbol}
          </span>

          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={value === null ? "" : String(value)}
            onChange={handleAmountChange}
            disabled={disabled}
            placeholder="0.00"
            aria-label={`Amount in ${currency}`}
            aria-invalid={!!error}
            className="text-tool-ink placeholder:text-tool-muted/40 h-full w-full min-w-0 bg-transparent py-3 text-xl font-semibold tracking-tight outline-none disabled:cursor-not-allowed"
          />
        </div>

        {/* Currency dropdown */}
        {isOpen && (
          <div
            role="listbox"
            aria-label="Select currency"
            className="border-tool-line bg-tool-card animate-in fade-in slide-in-from-top-2 absolute top-[calc(100%+10px)] left-2 z-50 w-[230px] overflow-hidden rounded-2xl border p-1.5 shadow-xl shadow-black/10 duration-150"
          >
            <p className="text-tool-muted px-3 py-2 text-[10px] font-bold tracking-wider uppercase">
              Select currency
            </p>

            {CURRENCIES.map((item) => {
              const Icon = item.icon;
              const active = item.code === currency;

              return (
                <button
                  key={item.code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => handleCurrencySelect(item.code)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${
                    active ? "bg-[var(--tool-accent)]/10" : "hover:bg-tool-card-sunken"
                  } `}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      active
                        ? "bg-[var(--tool-accent)]/15 text-[var(--tool-accent)]"
                        : "bg-tool-card-sunken text-tool-muted"
                    } `}
                  >
                    <Icon size={17} />
                  </span>

                  <span className="flex flex-1 flex-col">
                    <span className="text-tool-ink text-sm font-semibold">{item.code}</span>
                    <span className="text-tool-muted text-xs">{item.name}</span>
                  </span>

                  {active && <Check size={17} className="text-[var(--tool-accent)]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Input validation */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
          <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" />
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* Conversion loading / error */}
      {currency === "PKR" && isLoading && hasValue && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 animate-pulse">
          <Loader2 size={16} className="shrink-0 text-blue-500 animate-spin" />
          <p className="text-xs text-blue-700 dark:text-blue-400">
            Fetching exchange rate...
          </p>
        </div>
      )}

      {currency === "PKR" && conversionError && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
          <AlertCircle size={16} className="shrink-0 text-amber-500" />
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Unable to retrieve the exchange rate. Please try again.
          </p>
        </div>
      )}

      {/* Conversion result */}
      {showConversionInfo && currency === "PKR" && conversion && hasValue && (
  <div className="animate-in fade-in slide-in-from-top-1 overflow-hidden rounded-2xl border border-[var(--tool-accent)]/20 bg-[var(--tool-accent)]/[0.04] p-4 duration-200 sm:p-4">

    {/* USD equivalent */}
    <div className="flex min-w-0 items-center justify-between gap-3">
      <div className="flex shrink-0 items-center gap-2 text-tool-muted">
        <TrendingUp size={16} />
        <span className="text-sm font-medium">USD equivalent</span>
      </div>

      <p className="text-tool-ink text-xl font-bold tracking-tight tabular-nums">
        ${formattedAmount(conversion.convertedAmountUsd)}
      </p>
    </div>

    {/* Exchange rate */}
    <div className="border-tool-line mt-3 flex items-center justify-between gap-3 border-t pt-3">
      <span className="text-tool-muted text-xs font-medium">
        Exchange rate
      </span>

      <span className="text-tool-ink text-sm font-semibold tabular-nums">
        1 USD = Rs{" "}
        {conversion.exchangeRatePkrPerUsd.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    </div>

    {/* Rate timestamp */}
    <p className="text-tool-muted mt-2 text-[11px]">
      Rate updated {new Date(conversion.effectiveAt).toLocaleString()}
    </p>

    {/* Apply conversion */}
    <button
      type="button"
      onClick={handleApplyUsdConversion}
      disabled={disabled || isLoading || !conversion}
      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--tool-accent)] px-4 py-3 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <ArrowRightLeft size={16} />
      Apply USD Amount
    </button>
  </div>
)}
      {showConversionInfo && currency === "USD" && hasValue && (
        <p className="text-tool-muted flex items-center gap-1.5 text-xs">
          <Check size={13} className="text-emerald-500" />
          Amount entered in United States Dollars.
        </p>
      )}
    </div>
  );
};

export default CurrencyInput;

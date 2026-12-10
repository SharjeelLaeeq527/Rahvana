"use client";

import React from "react";
import { Plus } from "lucide-react";
import RahvanaCoin from "@/components/wallet/RahvanaCoin";
import { useWallet } from "@/app/context/WalletContext";

/** Header badge: "[coin] 25 credits | +". Opens the top-up modal. */
export function WalletBalancePill({ tone = "default" }: { tone?: "default" | "hero" }) {
  const { balance, isLoading, error, openTopup } = useWallet();

  const label = balance !== null ? `${balance}` : isLoading ? "..." : error ? "--" : "0";
  const toneCls =
    tone === "hero"
      ? "border-white/40 bg-white/70 text-brand hover:bg-white/90"
      : "border-rahvana-primary/20 bg-rahvana-primary/5 text-brand hover:bg-rahvana-primary/10";

  return (
    <button
      type="button"
      onClick={() => openTopup()}
      title={
        balance !== null ? `Rahvana Wallet: ${balance} credits. Click to top up.` : "Rahvana Wallet"
      }
      aria-label={
        balance !== null ? `Wallet balance ${balance} credits. Top up` : "Open Rahvana Wallet"
      }
      className={`flex h-9 items-center gap-1.5 rounded-full border pr-1 pl-1.5 text-[13px] font-bold transition-colors ${toneCls}`}
    >
      <RahvanaCoin size={20} />
      <span className="tabular-nums">{label}</span>
      <span className="text-brand hidden font-medium opacity-80 sm:inline">credits</span>
      <span className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-rahvana-primary text-white">
        <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </span>
    </button>
  );
}

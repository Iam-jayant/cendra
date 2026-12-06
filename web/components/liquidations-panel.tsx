"use client";

import { useEffect, useRef, useState } from "react";
import { SOL_DECIMALS, USDC_DECIMALS } from "../lib/config.ts";
import { formatUnits, parseUnits, toInputString } from "../lib/format.ts";
import type { HealthResult } from "../lib/ops.ts";
import { TokenIcon } from "./action-panel.tsx";
import { LockIcon, Spinner } from "./ui.tsx";
import { useCendra } from "./cendra-provider.tsx";

/** Health check and liquidation of any borrower's private account. */
export function LiquidationsPanel() {
  const w = useCendra();
  const {
    lending,
    lendingChecked,
    protocol,
    busy,
    stuck,
    privateMode,
    balances,
    unlocked,
    unlock,
  } = w;

  const [borrower, setBorrower] = useState("");
  const [amountText, setAmountText] = useState("");
  const [health, setHealth] = useState<{
    borrower: string;
    result: HealthResult;
  } | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [seize, setSeize] = useState<bigint | null>(null);
  const estimateRef = useRef(w.estimateSeize);
  estimateRef.current = w.estimateSeize;

  const typed = parseUnits(amountText, USDC_DECIMALS);
  useEffect(() => {
    if (!privateMode || typed === null || typed <= 0n) {
      setSeize(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void estimateRef.current(typed).then((v) => {
        if (!cancelled) setSeize(v);
      });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [privateMode, typed]);

  if (lending === null) {
    return (
      <div className="rounded-3xl bg-surface p-5 sm:p-6 font-app-sans text-left">
        <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">
          Liquidations
        </h2>
        {!lendingChecked ? (
          <p className="flex items-center gap-2 text-xs text-ink/55 py-6">
            <Spinner /> Loading the lending market...
          </p>
        ) : (
          <div className="mt-4 rounded-2xl bg-mist p-4">
            <p className="font-medium text-[14px] text-ink">
              Lending market is being initialized
            </p>
            <p className="mt-1 text-[13px] text-ink/60">
              Health checks and liquidations open together with the market.
            </p>
          </div>
        )}
      </div>
    );
  }

  const amount = parseUnits(amountText, USDC_DECIMALS);
  const amountValid = amount !== null && amount > 0n;
  const address = borrower.trim();
  const free =
    privateMode && unlocked && balances !== null ? balances.freeUsdc : null;
  const overFree =
    privateMode && amountValid && (free === null || amount > free);
  const blocked = busy || stuck !== null;
  const shown =
    health !== null && health.borrower === address ? health.result : null;

  const runCheck = async () => {
    if (!address || blocked || checkingHealth) return;
    setCheckingHealth(true);
    try {
      const result = await w.checkHealth(address);
      if (result !== undefined) setHealth({ borrower: address, result });
    } finally {
      setCheckingHealth(false);
    }
  };

  const handlePaste = async () => {
    try {
      if (navigator?.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text) setBorrower(text.trim());
      }
    } catch {
      // Clipboard access denied or unsupported
    }
  };

  const thresholdPercent = protocol
    ? `${Number(protocol.liquidationThresholdBps) / 100}%`
    : "80%";
  const closeFactorPercent = protocol
    ? `${Number(protocol.closeFactorBps) / 100}%`
    : "50%";
  const bonusPercent = protocol
    ? `${Number(protocol.liquidationBonusBps) / 100}%`
    : "5%";

  return (
    <div className="rounded-3xl bg-surface p-5 sm:p-6 font-app-sans text-left space-y-6">
      {/* 1. Header with Title and Subtitle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-black/[0.04]">
        <div>
          <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink flex items-center gap-2.5">
            <span>Liquidations</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Verified by MPC
            </span>
          </h2>
        </div>
      </div>

      {/* Unlock Viewing Key Banner if balances are encrypted */}
      {privateMode && !unlocked && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-ink p-5 text-white">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand text-ink">
              <LockIcon />
            </div>
            <div>
              <h3 className="text-[15px] font-medium text-white">
                Private balances are locked
              </h3>
              <p className="text-[13px] text-white/65 mt-0.5">
                Unlock your viewing key to liquidate using your shielded USDC.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void unlock()}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-sand px-5 text-[13px] font-medium text-ink transition-colors hover:bg-white"
          >
            <LockIcon /> Unlock private balances
          </button>
        </div>
      )}

      {/* Pending Liquidation Notice */}
      {w.pendingLiquidation !== null && (
        <div className="rounded-2xl bg-sand/60 p-4">
          <div className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-ink text-white flex items-center justify-center shrink-0 text-xs font-bold">
              !
            </div>
            <div className="flex-1">
              <p className="font-medium text-[13px] text-ink">
                A liquidation is currently processing
              </p>
              <p className="mt-0.5 text-[13px] text-ink/65">
                If the operation does not conclude before the lock timeout,
                release it to reclaim your repaid USDC.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void w.abandonLiquidation()}
                className="mt-3 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-ink hover:bg-[#2B2B2B] text-white text-[13px] font-medium transition cursor-pointer disabled:opacity-40"
              >
                {busy ? <Spinner /> : null} Release liquidation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Protocol Parameters Micro-cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-mist p-3.5 ">
          <span className="text-[11px] font-medium text-ink/55 block">
            Liquidation threshold
          </span>
          <span className="text-lg font-medium text-ink mt-0.5 block">
            {thresholdPercent}
          </span>
        </div>

        <div className="rounded-2xl bg-mist p-3.5 ">
          <span className="text-[11px] font-medium text-ink/55 block">
            Close factor
          </span>
          <span className="text-lg font-medium text-ink mt-0.5 block">
            {closeFactorPercent}
          </span>
        </div>

        <div className="rounded-2xl bg-mist p-3.5 ">
          <span className="text-[11px] font-medium text-ink/55 block">
            Liquidation bonus
          </span>
          <span className="text-lg font-medium text-emerald-700 mt-0.5 block">
            +{bonusPercent}
          </span>
        </div>
      </div>

      {/* Step 1: Health Check Box */}
      <div className="rounded-2xl bg-mist p-5 ">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-ink/80">
            1. Check the borrower
          </span>
          <button
            type="button"
            onClick={() => void handlePaste()}
            className="text-[11px] font-medium text-ink/65 hover:text-ink transition px-2 py-0.5 rounded-md bg-white border border-black/[0.06] cursor-pointer flex items-center gap-1 shadow-2xs"
          >
            <svg
              className="w-3 h-3 text-ink/55"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
            </svg>
            Paste
          </button>
        </div>

        <p className="text-xs text-ink/55 mb-3">
          Checked in MPC: no balances are revealed.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            value={borrower}
            onChange={(e) => setBorrower(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder="Borrower wallet address (e.g. 7xKX...)"
            className="flex-1 bg-white rounded-2xl px-3.5 py-2.5 text-xs font-mono text-ink border border-black/[0.06] focus:border-black/30 outline-none transition placeholder:text-ink/45 placeholder:font-sans"
          />

          <button
            type="button"
            disabled={address === "" || blocked || checkingHealth}
            onClick={() => void runCheck()}
            className="rounded-full bg-ink hover:bg-[#2B2B2B] text-white text-[13px] font-medium px-5 h-10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 shrink-0 shadow-xs"
          >
            {checkingHealth || (busy && health === null) ? <Spinner /> : null}
            Check Health
          </button>
        </div>

        {/* Live Health Status Result */}
        {shown !== null && (
          <div className="mt-3.5 pt-3 border-t border-black/[0.04]">
            {shown.unhealthy === true ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-red-50 text-red-700 text-xs font-medium border border-red-200/80">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                <span>
                  Below liquidation threshold (Eligible for liquidation)
                </span>
              </div>
            ) : shown.unhealthy === false ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-emerald-50 text-emerald-700 text-xs font-medium border border-emerald-200/80">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Healthy (Position is safely collateralized)</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-mist text-ink/70 text-xs font-medium border border-[#D8D4CB]">
                <span className="h-2 w-2 rounded-full bg-mist0" />
                <span>Health check inconclusive or account not found</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step 2: Liquidation Execution Box */}
      <div className="rounded-2xl bg-mist p-5 ">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-ink/80">
            2. Repay and seize collateral
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 mt-3">
          <input
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            className="min-w-0 flex-1 bg-transparent figure text-[30px] sm:text-[34px] text-ink outline-none placeholder:text-ink/25"
            aria-label="Repay amount in USDC"
          />

          <div className="bg-white rounded-full pl-2 pr-3.5 py-1.5 flex items-center gap-2 shrink-0">
            <TokenIcon symbol={privateMode ? "cUSDC" : "USDC"} />
            <span className="text-sm font-medium text-ink">
              {privateMode ? "cUSDC" : "USDC"}
            </span>
          </div>
        </div>

        {/* Balance row with 50% & Max quick-fill buttons */}
        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-black/[0.04]">
          <span className="text-xs text-ink/55">
            Your {privateMode ? "shielded" : "available"} USDC:{" "}
            <span className="font-medium text-ink">
              {free === null
                ? privateMode
                  ? "locked"
                  : "0.00 USDC"
                : `${formatUnits(free, USDC_DECIMALS)} USDC`}
            </span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={free === null || free === 0n}
              onClick={() =>
                free !== null &&
                setAmountText(toInputString(free / 2n, USDC_DECIMALS))
              }
              className="rounded-full bg-white hover:bg-line text-ink text-[12px] font-medium px-3 py-1 transition cursor-pointer disabled:opacity-30"
            >
              50%
            </button>
            <button
              type="button"
              disabled={free === null || free === 0n}
              onClick={() =>
                free !== null &&
                setAmountText(toInputString(free, USDC_DECIMALS))
              }
              className="rounded-full bg-white hover:bg-line text-ink text-[12px] font-medium px-3 py-1 transition cursor-pointer disabled:opacity-30"
            >
              Max
            </button>
          </div>
        </div>

        {/* Estimated Seized SOL Calculation */}
        {seize !== null && amountValid && (
          <div className="mt-3.5 p-3.5 rounded-2xl bg-white border border-black/[0.06] flex items-center justify-between gap-3 shadow-2xs">
            <div>
              <span className="text-xs font-medium text-ink block">
                Collateral you receive
              </span>
              <span className="text-[11px] text-ink/55 mt-0.5 block">
                Includes the +{bonusPercent} bonus
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-base font-medium text-emerald-700">
                {formatUnits(seize, SOL_DECIMALS)}
              </span>
              <TokenIcon symbol="SOL" />
              <span className="text-xs font-medium text-ink">SOL</span>
            </div>
          </div>
        )}

        {/* Over shielded balance warning */}
        {overFree && (
          <p className="mt-3 rounded-2xl bg-red-50 px-3.5 py-2 text-xs text-red-700 border border-red-200/60">
            {free === null
              ? "Unlock private balances to liquidate with shielded USDC."
              : "This amount is more than your shielded USDC balance."}
          </p>
        )}

        {/* Privacy Note */}
        <div className="mt-3 text-xs text-ink/45 leading-relaxed">
          {privateMode ? (
            <p className="flex items-center gap-1.5 text-ink/55">
              <LockIcon />
              <span>Amounts stay encrypted.</span>
            </p>
          ) : (
            <p>
              Your USDC is returned if the liquidation is refused. Amounts are
              public onchain.
            </p>
          )}
        </div>

        {/* Primary Liquidate Action Button */}
        <button
          type="button"
          disabled={
            address === "" ||
            !amountValid ||
            blocked ||
            (privateMode && (free === null || overFree))
          }
          onClick={() =>
            privateMode
              ? void w
                  .privateLiquidate(address, amount ?? 0n)
                  .then((ok) => (ok ? setAmountText("") : undefined))
              : void w
                  .liquidate(address, amount ?? 0n)
                  .then(() => setAmountText(""))
          }
          className={`w-full h-12 rounded-full font-medium text-[15px] transition-colors mt-4 flex items-center justify-center gap-2 ${
            address === "" ||
            !amountValid ||
            blocked ||
            (privateMode && (free === null || overFree))
              ? "bg-mist text-ink/35 cursor-not-allowed"
              : "bg-ink hover:bg-[#2B2B2B] text-white cursor-pointer"
          }`}
        >
          {busy ? <Spinner /> : null}
          {address === ""
            ? "Enter borrower wallet address"
            : !amountValid
              ? "Enter an amount to repay"
              : overFree
                ? "Insufficient shielded USDC"
                : "Liquidate"}
        </button>
      </div>
    </div>
  );
}

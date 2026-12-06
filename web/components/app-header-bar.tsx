"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { formatUnits, shortAddress } from "../lib/format.ts";
import { USDC_DECIMALS } from "../lib/config.ts";
import { useCendra } from "./cendra-provider.tsx";
import { CendraLogo } from "./brand-logo.tsx";
import { WalletAvatar } from "./wallet-avatar.tsx";

const ICON = {
  className: "h-[18px] w-[18px] shrink-0",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const ROW =
  "flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 text-left text-[14px] text-ink transition-colors hover:bg-mist disabled:opacity-50";

function AccountMenu({ address }: { address: string }) {
  const { disconnect } = useWallet();
  const { unlocked, unlock, lock } = useCendra();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const ref = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setCopied("idle");
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const short = shortAddress(address);

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied("done");
      window.setTimeout(() => setCopied("idle"), 1500);
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account ${short}`}
        onClick={() => (open ? close() : setOpen(true))}
        className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-surface py-1 pl-1 pr-3 text-[13px] transition-colors hover:bg-white"
      >
        <WalletAvatar address={address} size={34} />
        <span className="hidden font-mono tracking-normal text-ink sm:inline">
          {short}
        </span>
        <svg
          {...ICON}
          className={`h-4 w-4 text-ink/60 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-72 rounded-3xl bg-white p-2 shadow-[0_20px_60px_rgba(17,17,17,0.16)] animate-in fade-in zoom-in-95"
        >
          <div className="flex items-center gap-3 px-3 py-3">
            <WalletAvatar address={address} size={44} />
            <div className="min-w-0">
              <p className="font-mono text-[14px] text-ink">{short}</p>
              <p className="text-[12px] text-ink/50">Connected</p>
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            className={ROW}
            onClick={() => void copy()}
          >
            <svg {...ICON}>
              {copied === "done" ? (
                <path d="M20 6 9 17l-5-5" />
              ) : (
                <>
                  <rect x="9" y="9" width="12" height="12" rx="2" />
                  <path d="M5 15V5a2 2 0 0 1 2-2h8" />
                </>
              )}
            </svg>
            {copied === "done" ? "Address copied" : "Copy address"}
          </button>
          {copied === "failed" && (
            <p
              role="status"
              className="rounded-2xl bg-mist px-3 py-3 text-[12px] text-ink"
            >
              The browser blocked copying. Select the address:
              <span className="mt-1 block select-all break-all font-mono">
                {address}
              </span>
            </p>
          )}
          <button
            type="button"
            role="menuitem"
            className={ROW}
            onClick={() => {
              close();
              if (unlocked) lock();
              else void unlock();
            }}
          >
            <svg {...ICON}>
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path
                d={
                  unlocked
                    ? "M8 11V7a4 4 0 0 1 8 0v4"
                    : "M8 11V7a4 4 0 0 1 7.5-2"
                }
              />
            </svg>
            {unlocked ? "Lock private balances" : "Unlock private balances"}
          </button>
          <button
            type="button"
            role="menuitem"
            className={`${ROW} text-red-700`}
            onClick={() => {
              close();
              void disconnect();
            }}
          >
            <svg {...ICON}>
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="m16 17 5-5-5-5M21 12H9" />
            </svg>
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}

interface AppHeaderBarProps {
  onToggleSidebar?: () => void;
}

/** Menu and logo on phones; the SOL price and the account on every screen. */
export function AppHeaderBar({ onToggleSidebar }: AppHeaderBarProps) {
  const { publicKey } = useWallet();
  const { price } = useCendra();
  const usdc = (v: bigint) => formatUnits(v, USDC_DECIMALS);

  return (
    <header className="sticky top-0 z-30 flex h-[4.5rem] items-center justify-between gap-3 bg-page/90 px-4 backdrop-blur sm:px-6 lg:justify-end">
      <div className="flex items-center gap-2.5 lg:hidden">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Open menu"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-surface text-ink transition-colors hover:bg-white"
          >
            <svg {...ICON} className="h-5 w-5">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        )}
        <a href="/" aria-label="Cendra home" className="flex">
          <CendraLogo size={32} />
        </a>
      </div>

      <div className="flex items-center gap-2">
        {publicKey !== null && (
          <span className="hidden h-11 items-center gap-2 rounded-full bg-surface px-4 text-[13px] sm:inline-flex">
            <span className="text-ink/50">SOL</span>
            <span className="figure text-[14px] tracking-[-0.01em] text-ink">
              ${usdc(price.price)}
            </span>
          </span>
        )}
        {publicKey !== null && <AccountMenu address={publicKey.toBase58()} />}
      </div>
    </header>
  );
}

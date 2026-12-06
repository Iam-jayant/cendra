"use client";

import React from "react";
import { TokenLogo } from "./token-logo.tsx";

interface AppWelcomeProps {
  onConnect: () => void;
  connecting: boolean;
}

const TOKENS = [
  { symbol: "cCENDRA", name: "Confidential Cendra" },
  { symbol: "cSOL", name: "Confidential Solana" },
  { symbol: "cUSDC", name: "Confidential USD Coin" },
] as const;

function HiddenValue() {
  return (
    <span
      className="flex shrink-0 gap-1 sm:gap-[5px]"
      role="img"
      aria-label="Hidden balance"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          className="h-1 w-1 rounded-full sm:h-1.5 sm:w-1.5 bg-[#8C8880]"
        />
      ))}
    </span>
  );
}

// The shell sets Inter; regular weight keeps this screen quiet.
export function AppWelcome({ onConnect, connecting }: AppWelcomeProps) {
  return (
    <div className="flex w-full flex-1 shrink-0 flex-col items-center justify-center rounded-[18px] border border-black/[0.07] bg-white px-4 pb-8 pt-[68px] text-center font-normal text-[#111111] shadow-[0_2px_12px_rgba(0,0,0,0.03)] sm:px-8 sm:py-14">
      <h1 className="max-w-[560px] text-balance text-[29px] leading-[1.14] tracking-[-0.02em] sm:text-[39px] lg:text-[48px]">
        Borrow and earn. Keep it confidential.
      </h1>

      <p className="mt-5 max-w-[460px] text-pretty text-[14px] leading-[1.55] text-black/60 sm:text-[16px]">
        Balances and positions stay encrypted. Only you can read them.
      </p>

      <button
        type="button"
        onClick={onConnect}
        disabled={connecting}
        className="mt-7 inline-flex cursor-pointer items-center gap-2 rounded-[6px] bg-[#111111] px-6 py-3.5 text-[14px] text-white transition hover:bg-[#2B2B2B] disabled:opacity-50"
      >
        <svg
          aria-hidden="true"
          className="h-[17px] w-[17px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M7 15h.01" />
          <rect x="16" y="10" width="6" height="4" rx="1" />
        </svg>
        {connecting ? "Connecting..." : "Connect wallet"}
      </button>

      {/* Portfolio preview: values stay hidden until a wallet is connected. */}
      <div className="mt-10 w-full max-w-[408px] rounded-[17px] border border-black/[0.08] bg-[#F7F6F3] p-3.5 text-left shadow-[0_22px_45px_-12px_rgba(0,0,0,0.16)] sm:p-5">
        <div className="flex items-center justify-between pb-2">
          <span className="text-[14px] text-black/55">Portfolio</span>
          <HiddenValue />
        </div>
        <ul>
          {TOKENS.map((token) => (
            <li
              key={token.symbol}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
                <TokenLogo symbol={token.symbol} size={34} />
                <div className="min-w-0">
                  <p className="text-[14px] leading-tight">{token.symbol}</p>
                  <p className="mt-1 text-[11px] leading-tight sm:text-[11.5px] text-black/55">
                    {token.name}
                  </p>
                </div>
              </div>
              <HiddenValue />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

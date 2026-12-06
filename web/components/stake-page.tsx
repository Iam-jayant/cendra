"use client";

import React from "react";
import Link from "next/link";
import { CendraLockup } from "./brand-logo.tsx";
import { Footer } from "./landing/footer.tsx";
import { LINKS } from "./landing/links.ts";

// Token and staking registry details.
const TOKEN = {
  name: "CENDRA",
  mint: "",
  /** DexScreener pair address on Solana. Set it to turn the chart on. */
  dexscreenerPair: "",
};

const STATS = [
  { label: "Total staked", value: "—" },
  { label: "Stakers", value: "—" },
  { label: "Reward rate", value: "—" },
  { label: "Lock period", value: "—" },
];

const FAQ = [
  {
    q: "How does CENDRA staking work?",
    a: "Stake CENDRA to participate in protocol governance and earn protocol rewards distributed from lending market reserves.",
  },
  {
    q: "Where do staking rewards come from?",
    a: "Rewards are funded by the protocol reserve factor accrued on lending market interest.",
  },
  {
    q: "Is the staking contract open source?",
    a: "Yes, all protocol programs, circuits, and specifications are public in the Cendra GitHub repository.",
  },
  {
    q: "Where do I follow updates?",
    a: "X and Telegram, linked in the footer.",
  },
];

const card = "rounded-2xl border border-black/[0.08] bg-white p-5 sm:p-6";

export function StakePage() {
  const pair = TOKEN.dexscreenerPair.trim();
  return (
    <div className="min-h-screen bg-[#F5F3EF] text-[#111111] font-sans antialiased">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Cendra home">
          <CendraLockup />
        </Link>
        <Link
          href="/app"
          className="rounded-[8px] bg-black px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800 transition"
        >
          Launch app
        </Link>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-20">
        <section className="pt-8 pb-10 text-center">
          <span className="inline-flex rounded-full border border-black/15 bg-white px-3 py-1.5 text-[12px] font-medium text-black/70">
            CENDRA Staking
          </span>
          <h1
            className="mt-5 text-[40px] sm:text-[56px] font-[500] tracking-[-0.035em] leading-[1.05]"
            style={{
              fontFamily:
                "var(--font-telegraf), ui-sans-serif, system-ui, sans-serif",
            }}
          >
            Stake and share in Cendra
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-[1.6] text-black/60">
            Stake CENDRA tokens to participate in protocol governance and track
            on-chain staking metrics.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className={card}>
              <div className="text-[12px] text-black/50">{s.label}</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight">
                {s.value}
              </div>
            </div>
          ))}
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className={card}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Price chart</h2>
              <span className="text-[12px] text-black/50">DexScreener</span>
            </div>
            {pair !== "" ? (
              <iframe
                title="Cendra token chart"
                src={`https://dexscreener.com/solana/${encodeURIComponent(pair)}?embed=1&theme=light&trades=0&info=0`}
                className="h-[420px] w-full rounded-xl border-0"
                loading="lazy"
              />
            ) : (
              <div className="flex h-[420px] items-center justify-center rounded-xl border border-dashed border-black/15 text-sm text-black/45">
                Market chart unavailable
              </div>
            )}
          </div>

          <div className={card}>
            <h2 className="text-base font-semibold">Stake</h2>
            <label
              className="mt-4 block text-[12px] text-black/50"
              htmlFor="stake-amount"
            >
              Amount
            </label>
            <input
              id="stake-amount"
              disabled
              placeholder="0.00"
              className="mt-1 w-full rounded-xl border border-black/10 bg-black/[0.03] px-4 py-3 text-lg text-black/40"
            />
            <dl className="mt-4 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-black/50">Your stake</dt>
                <dd>0.00 CENDRA</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-black/50">Pending rewards</dt>
                <dd>0.00 CENDRA</dd>
              </div>
            </dl>
            <Link
              href="/app"
              className="mt-5 block w-full rounded-xl bg-black py-3 text-center text-sm font-semibold text-white hover:bg-neutral-800 transition"
            >
              Open Lending App
            </Link>
            <div className="mt-5 space-y-1 text-[12px] text-black/50">
              <div>
                Token: <span className="text-black/70">{TOKEN.name}</span>
              </div>
              {TOKEN.mint !== "" && (
                <div className="break-all">
                  Mint:{" "}
                  <span className="font-mono text-black/70">{TOKEN.mint}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="mb-4 text-xl font-semibold tracking-tight">
            Questions
          </h2>
          <div className="divide-y divide-black/[0.08] rounded-2xl border border-black/[0.08] bg-white">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="cursor-pointer list-none text-[15px] font-medium">
                  {f.q}
                </summary>
                <p className="mt-2 text-[14px] leading-[1.6] text-black/60">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <p className="mt-8 text-center text-[12px] text-black/45">
          Follow updates on{" "}
          <a
            className="underline"
            href={LINKS.x}
            target="_blank"
            rel="noreferrer"
          >
            X
          </a>{" "}
          and{" "}
          <a
            className="underline"
            href={LINKS.telegram}
            target="_blank"
            rel="noreferrer"
          >
            Telegram
          </a>
          . Not financial advice.
        </p>
      </main>

      <Footer />
    </div>
  );
}

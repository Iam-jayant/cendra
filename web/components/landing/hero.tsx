"use client";

import React from "react";
import { Navbar } from "./navbar.tsx";
import { HeroSeam } from "./hero-seam.tsx";
import { HeroLights } from "./hero-lights.tsx";

const FACTS = [
  {
    title: "Encrypted onchain",
    text: "Balances, collateral, debt and amounts.",
  },
  {
    title: "Checked by Arcium",
    text: "Lending rules run in multi-party computation.",
  },
  {
    title: "Readable by you",
    text: "Your Viewing Key decrypts your own position.",
  },
];

export function Hero() {
  return (
    <section className="bg-[#F5F3EF] pt-1 sm:pt-2 pb-6 sm:pb-10">
      <div className="w-full px-4 sm:px-8 xl:px-[70px]">
        <Navbar />
      </div>

      <div className="w-full px-4 sm:px-8 xl:px-[70px] mt-3 sm:mt-3.5">
        <div className="relative isolate flex flex-col overflow-hidden rounded-[20px] sm:rounded-[28px] bg-[#0D0D0D]">
          <HeroLights />
          <div className="mx-auto flex w-full max-w-[1040px] flex-col items-center px-5 pb-10 pt-2 sm:pb-0 text-center sm:px-10 sm:pt-20">
            <h1 className="text-balance text-[clamp(2.5rem,1rem+6.4vw,6rem)] font-extralight leading-[1.02] tracking-tight text-white">
              Confidential Onchain Finance
            </h1>

            <p className="mt-5 max-w-[600px] text-pretty text-base leading-[1.6] text-white/65 sm:mt-7 sm:text-lg lg:text-xl">
              Lend and borrow on Solana without publishing your position. Cendra
              keeps your balances, collateral and debt encrypted.
            </p>

            <div className="mt-8 flex w-full flex-col gap-3 min-[420px]:w-auto min-[420px]:flex-row sm:mt-10">
              <a
                href="/app"
                className="rounded-[10px] bg-[#F4F2EE] px-7 py-3 text-sm font-normal text-[#111111] sm:py-3.5 sm:font-semibold transition hover:bg-white focus-visible:!outline-white"
              >
                Launch App
              </a>
              <a
                href="https://github.com/Iam-jayant/cendra"
                target="_blank"
                rel="noreferrer"
                className="rounded-[10px] border border-white/20 px-7 py-3 text-sm font-normal text-white sm:py-3.5 transition hover:bg-white/[0.08] focus-visible:!outline-white"
              >
                View on GitHub
              </a>
            </div>
          </div>

          <div className="relative order-first mx-auto mt-8 w-[86%] max-w-[580px] sm:order-none sm:mt-10 sm:w-[80%]">
            <div aria-hidden="true" className="hero-horizon max-sm:hidden" />
            <div className="hero-mark">
              <HeroSeam />
            </div>
          </div>

          <dl className="relative grid gap-px border-t border-white/10 bg-white/10 sm:grid-cols-3">
            {FACTS.map((fact) => (
              <div
                key={fact.title}
                className="bg-[#0D0D0D] px-6 py-5 text-center sm:px-6 sm:py-7 lg:px-10"
              >
                <dt className="text-base text-white sm:text-lg">
                  {fact.title}
                </dt>
                <dd className="mt-1 text-pretty text-[13px] leading-snug text-white/55 sm:text-sm">
                  {fact.text}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

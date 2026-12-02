"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * One borrow, read two ways. The chain stores ciphertext and a single
 * "applied" result; the owner decrypts the same record in the browser. The
 * figures are an illustration of one operation, not live data.
 */

type View = "chain" | "you";

interface Row {
  label: string;
  cipher: string;
  plain: string;
}

const ROWS: readonly Row[] = [
  { label: "Amount", cipher: "9f3a 41c7 e0b2 7d02", plain: "3.00 USDC" },
  { label: "Debt shares", cipher: "52d1 0a77 b0e9 a3c4", plain: "2,999,742" },
  { label: "Collateral", cipher: "c18e 6f20 94d7 3b5a", plain: "0.19 SOL" },
  { label: "Health", cipher: "07ab f3d9 2e61 c8f0", plain: "3.00" },
];

const GLYPHS = "0123456789abcdef";
const DURATION_MS = 620;
const STAGGER_MS = 90;
const AUTO_REVEAL_MS = 2200;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Eases `from` into `to`, resolving left to right through random glyphs. */
function useScramble(target: string, delayMs: number): string {
  const [shown, setShown] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    if (current.current === target) return;
    const from = current.current;
    if (prefersReducedMotion()) {
      current.current = target;
      setShown(target);
      return;
    }
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (start === 0) start = now + delayMs;
      const p = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
      const length = Math.round(from.length + (target.length - from.length) * p);
      const resolved = Math.floor(target.length * p);
      let out = "";
      for (let i = 0; i < length; i += 1) {
        const ch = target[i] ?? " ";
        if (i < resolved || ch === " " || ch === "," || ch === ".") {
          out += ch;
        } else {
          out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setShown(p >= 1 ? target : out);
      if (p < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        current.current = target;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delayMs]);

  return shown;
}

function Value({
  text,
  index,
  encrypted,
}: {
  text: string;
  index: number;
  encrypted: boolean;
}) {
  const shown = useScramble(text, index * STAGGER_MS);
  return (
    <dd
      className={
        encrypted
          ? "font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[13px] tracking-[0.02em] text-white/45"
          : "text-[17px] font-medium tabular-nums tracking-tight text-[#F4F2EE]"
      }
    >
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </dd>
  );
}

function LockGlyph() {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function KeyGlyph() {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l9-9M16 7l3 3" />
    </svg>
  );
}

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F2EE]";

export function HeroLedger() {
  const [view, setView] = useState<View>("chain");
  const touched = useRef(false);

  // One orchestrated moment: the record decrypts once after load, unless the
  // visitor has already chosen a view.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const id = window.setTimeout(() => {
      if (!touched.current) setView("you");
    }, AUTO_REVEAL_MS);
    return () => window.clearTimeout(id);
  }, []);

  const choose = (next: View) => {
    touched.current = true;
    setView(next);
  };

  const encrypted = view === "chain";

  return (
    <figure
      className="w-[440px] rounded-[18px] border border-white/[0.1] bg-[#141413] shadow-[0_50px_90px_-40px_rgba(0,0,0,0.9)]"
      aria-label="One borrow shown as the chain sees it and as its owner sees it"
    >
      <div className="flex items-center justify-between px-6 pt-5">
        <div>
          <div className="text-[15px] font-medium text-[#F4F2EE]">
            Borrow USDC
          </div>
          <div className="mt-0.5 text-[12px] text-white/45">Pool operation · illustration</div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[12px] text-white/60">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#F4F2EE]"
            aria-hidden="true"
          />
          Applied
        </span>
      </div>

      <div
        role="group"
        aria-label="Choose who is reading the record"
        className="mx-6 mt-5 grid grid-cols-2 rounded-[10px] bg-black/40 p-1 text-[13px]"
      >
        {(
          [
            ["chain", "What the chain sees"],
            ["you", "What you see"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => choose(id)}
            className={`rounded-[7px] px-3 py-2 font-medium transition-colors ${focusRing} ${
              view === id
                ? "bg-[#F4F2EE] text-[#111111]"
                : "text-white/55 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <dl className="mt-4 px-6">
        <div className="flex items-center justify-between border-t border-white/[0.07] py-3.5">
          <dt className="text-[13px] text-white/50">Instruction</dt>
          <dd className="font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[13px] text-[#F4F2EE]">
            pool_op · borrow
          </dd>
        </div>
        {ROWS.map((row, i) => (
          <div
            key={row.label}
            className="flex items-center justify-between border-t border-white/[0.07] py-3.5"
          >
            <dt className="text-[13px] text-white/50">{row.label}</dt>
            <Value
              text={encrypted ? row.cipher : row.plain}
              index={i}
              encrypted={encrypted}
            />
          </div>
        ))}
        <div className="flex items-center justify-between border-t border-white/[0.07] py-3.5">
          <dt className="text-[13px] text-white/50">Result</dt>
          <dd className="font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[13px] text-[#F4F2EE]">
            applied
          </dd>
        </div>
      </dl>

      <figcaption className="flex items-start gap-2.5 rounded-b-[18px] border-t border-white/[0.07] bg-black/25 px-6 py-4 text-[12px] leading-[1.5] text-white/55">
        <span className="mt-0.5 text-white/70">
          {encrypted ? <LockGlyph /> : <KeyGlyph />}
        </span>
        <span>
          {encrypted
            ? "Public on-chain: ciphertext and one result bit."
            : "Decrypted in your browser with your Viewing Key."}
        </span>
      </figcaption>
    </figure>
  );
}

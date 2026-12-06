"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl bg-surface p-5 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function CardTitle({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-ink">
        {children}
      </h2>
      {right}
    </div>
  );
}

type Variant = "primary" | "dark" | "ghost";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-cendra-black text-white hover:bg-cendra-ink disabled:bg-cendra-mist disabled:text-cendra-ink/40",
  dark: "bg-cendra-black text-cendra-white hover:bg-cendra-ink disabled:bg-cendra-mist disabled:text-cendra-ink/40",
  ghost:
    "bg-transparent text-cendra-black ring-1 ring-black/15 hover:bg-cendra-mist disabled:text-cendra-ink/40",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 h-11 rounded-full px-6 text-[14px] font-medium transition-colors duration-150 disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
    />
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "dark" | "good" | "warn" | "bad";
}) {
  const tones = {
    neutral: "bg-cendra-mist text-cendra-ink",
    dark: "bg-cendra-black text-cendra-bone",
    good: "bg-emerald-100 text-emerald-800",
    warn: "bg-sand text-ink",
    bad: "bg-red-100 text-red-800",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function LockIcon({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function Spinner() {
  return (
    <span
      className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden
    />
  );
}

export function Notice({
  tone = "warn",
  children,
}: {
  tone?: "warn" | "bad" | "info";
  children: ReactNode;
}) {
  const tones = {
    warn: "bg-sand/60 text-ink ring-transparent",
    bad: "bg-red-50 text-red-800 ring-red-200",
    info: "bg-cendra-mist text-cendra-ink ring-black/5",
  } as const;
  return (
    <div
      className={`rounded-2xl px-4 py-3 text-[14px] ring-1 ${tones[tone]}`}
      role={tone === "bad" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

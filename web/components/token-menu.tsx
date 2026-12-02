"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { TokenLogo } from "./token-logo.tsx";

export interface TokenOption {
  id: string;
  symbol: string;
  name: string;
  /** Right-aligned detail, such as the balance. */
  detail?: string | undefined;
}

/**
 * Token picker for an amount field. The button shows the current token and
 * opens a list of every option; nothing changes until one is chosen.
 */
export function TokenMenu({
  selected,
  options,
  onSelect,
}: {
  selected: string;
  options: ReadonlyArray<TokenOption>;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const listId = useId();
  const current = options.find((o) => o.id === selected) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent | TouchEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const index = Math.max(
      0,
      options.findIndex((o) => o.id === selected),
    );
    items.current[index]?.focus();
  }, [open, options, selected]);

  if (current === undefined) return null;

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };

  const move = (from: number, step: number) => {
    const next = (from + step + options.length) % options.length;
    items.current[next]?.focus();
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="flex cursor-pointer items-center gap-2 rounded-xl border border-black/[0.06] bg-white px-3 py-1.5 shadow-2xs transition hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
      >
        <TokenLogo symbol={current.symbol} size={24} />
        <span className="text-sm font-semibold text-gray-900">{current.symbol}</span>
        <svg
          className={`h-3.5 w-3.5 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open ? (
        <div
          id={listId}
          role="listbox"
          aria-label="Choose a token"
          className="absolute right-0 top-full z-30 mt-2 w-[250px] overflow-hidden rounded-xl border border-black/[0.08] bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.25)]"
          onKeyDown={(event) => {
            const index = items.current.findIndex(
              (el) => el === document.activeElement,
            );
            if (event.key === "Escape") {
              event.preventDefault();
              close(true);
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              move(index, 1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              move(index, -1);
            } else if (event.key === "Tab") {
              setOpen(false);
            }
          }}
        >
          {options.map((option, i) => {
            const active = option.id === selected;
            return (
              <button
                key={option.id}
                ref={(el) => {
                  items.current[i] = el;
                }}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  if (!active) onSelect(option.id);
                  close(true);
                }}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition focus-visible:bg-black/[0.06] focus-visible:outline-none ${
                  active ? "bg-black/[0.04]" : "hover:bg-black/[0.04]"
                }`}
              >
                <TokenLogo symbol={option.symbol} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-gray-900">
                    {option.symbol}
                  </span>
                  <span className="block truncate text-[11px] text-gray-500">
                    {option.name}
                  </span>
                </span>
                {option.detail !== undefined ? (
                  <span className="text-[12px] tabular-nums text-gray-600">
                    {option.detail}
                  </span>
                ) : null}
                {active ? (
                  <svg
                    className="h-4 w-4 text-gray-900"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

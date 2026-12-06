"use client";

import React from "react";
import { CendraLockup, CendraLogo } from "./brand-logo.tsx";

export type AppTab =
  | "dashboard"
  | "deposit"
  | "withdraw"
  | "collateral"
  | "borrow"
  | "supply"
  | "activity"
  | "liquidations"
  // Backward compatibility aliases
  | "shield"
  | "unshield"
  | "earn"
  | "privacy";

interface AppSidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isOpen?: boolean;
  onClose?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

const ICON_PROPS = {
  className: "h-[18px] w-[18px] shrink-0",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const NAV: ReadonlyArray<{ id: AppTab; label: string; icon: React.ReactNode }> =
  [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: (
        <svg {...ICON_PROPS}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: "deposit",
      label: "Deposit",
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      ),
    },
    {
      id: "withdraw",
      label: "Withdraw",
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M4.5 4.5l15 15" />
        </svg>
      ),
    },
    {
      id: "collateral",
      label: "Collateral",
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M12 2 2 7l10 5 10-5-10-5z" />
          <path d="m2 17 10 5 10-5" />
          <path d="m2 12 10 5 10-5" />
        </svg>
      ),
    },
    {
      id: "borrow",
      label: "Borrow",
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M22 2 11 13" />
          <path d="M22 2 15 22l-4-9-9-4 20-7z" />
        </svg>
      ),
    },
    {
      id: "supply",
      label: "Earn",
      icon: (
        <svg {...ICON_PROPS}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v10M9.5 9.5C9.5 8.4 10.6 8 12 8s2.5.6 2.5 1.7c0 2.4-5 1.3-5 3.8 0 1.1 1.1 1.7 2.5 1.7s2.5-.5 2.5-1.7" />
        </svg>
      ),
    },
    {
      id: "activity",
      label: "Activity",
      icon: (
        <svg {...ICON_PROPS}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      ),
    },
    {
      id: "liquidations",
      label: "Liquidations",
      icon: (
        <svg {...ICON_PROPS}>
          <path d="M12 3v18" />
          <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
          <path d="m16 16 3-8 3 8c-.9.65-1.9 1-3 1s-2.1-.35-3-1z" />
          <path d="m2 16 3-8 3 8c-.9.65-1.9 1-3 1s-2.1-.35-3-1z" />
          <path d="M7 21h10" />
        </svg>
      ),
    },
  ];

/** A floating panel on wide screens; a drawer below that. */
export function AppSidebar({
  activeTab,
  onSelectTab,
  isOpen = false,
  onClose,
  isCollapsed = false,
  onToggleCollapse,
}: AppSidebarProps) {
  const active =
    activeTab === "shield"
      ? "deposit"
      : activeTab === "unshield"
        ? "withdraw"
        : activeTab === "earn"
          ? "supply"
          : activeTab;

  return (
    <aside
      aria-label="App navigation"
      className={`fixed inset-y-3 left-3 z-50 flex select-none flex-col rounded-3xl bg-surface p-3 transition-[transform,width] duration-300 ease-out ${
        isCollapsed ? "w-[4.5rem]" : "w-60"
      } ${isOpen ? "translate-x-0 shadow-[0_24px_60px_rgba(17,17,17,0.25)]" : "-translate-x-[120%] lg:translate-x-0"}`}
    >
      <div
        className={`flex h-12 items-center ${isCollapsed ? "justify-center" : "justify-between px-2"}`}
      >
        <a
          href="/"
          aria-label="Cendra home"
          className="transition-opacity hover:opacity-75"
        >
          {isCollapsed ? <CendraLogo size={32} /> : <CendraLockup size={30} />}
        </a>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink/60 hover:bg-white hover:text-ink lg:hidden"
          >
            <svg {...ICON_PROPS} className="h-5 w-5">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <nav aria-label="App" className="mt-6 flex-1 overflow-y-auto">
        <ul className="space-y-1">
          {NAV.map((item) => {
            const current = active === item.id;
            return (
              <li key={item.id} className="group relative">
                <button
                  type="button"
                  aria-current={current ? "page" : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose?.();
                  }}
                  className={`flex h-11 w-full cursor-pointer items-center gap-3 rounded-full text-[14px] font-medium transition-colors ${
                    isCollapsed ? "w-11 justify-center" : "px-4"
                  } ${
                    current
                      ? "bg-ink text-white"
                      : "text-ink/60 hover:bg-white hover:text-ink"
                  }`}
                >
                  {item.icon}
                  {!isCollapsed && item.label}
                </button>
                {isCollapsed && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs text-white opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                  >
                    {item.label}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {onToggleCollapse && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`hidden h-11 cursor-pointer items-center gap-3 rounded-full text-[14px] font-medium text-ink/60 transition-colors hover:bg-white hover:text-ink lg:flex ${
            isCollapsed ? "w-11 justify-center" : "px-4"
          }`}
        >
          <svg {...ICON_PROPS}>
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M9 4v16" />
          </svg>
          {!isCollapsed && "Collapse"}
        </button>
      )}
    </aside>
  );
}

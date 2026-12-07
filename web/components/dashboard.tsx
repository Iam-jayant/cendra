"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { bandEdgesBps, borrowRateBps, RATE_SOURCE_BAND } from "@cendrahq/sdk";
import type { ReactNode } from "react";
import { SOL_DECIMALS, USDC_DECIMALS } from "../lib/config.ts";
import { formatUnits } from "../lib/format.ts";
import {
  formatBps,
  indexesAt,
  marketStats,
  positionValues,
} from "../lib/lend.ts";
import { borrowMetrics, healthOf, type Health } from "../lib/metrics.ts";
import { ActionPanel } from "./action-panel.tsx";
import { ActivityPanel } from "./activity-panel.tsx";
import type { AppTab } from "./app-sidebar.tsx";
import { LiquidationsPanel } from "./liquidations-panel.tsx";
import { PrivacyPanel } from "./privacy-panel.tsx";
import { TokenLogo } from "./token-logo.tsx";
import { LockIcon, Spinner } from "./ui.tsx";
import { useNowSeconds } from "./use-now.ts";
import { useCendra } from "./cendra-provider.tsx";

const HEALTH_STYLE: Record<Health, { label: string; dot: string }> = {
  none: { label: "No debt", dot: "bg-emerald-600" },
  healthy: { label: "Healthy", dot: "bg-emerald-600" },
  moderate: { label: "Moderate", dot: "bg-amber-600" },
  high: { label: "At risk", dot: "bg-red-600" },
};

const SURFACE = "rounded-3xl bg-surface p-5 sm:p-6";
const TITLE = "text-[18px] font-semibold tracking-[-0.02em] text-ink";
const PILL_DARK =
  "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#2B2B2B] disabled:cursor-not-allowed disabled:opacity-50";

/** A value nobody can read until the Viewing Key is unlocked. */
function Hidden({ size = "h-5 w-5" }: { size?: string }) {
  return (
    <span
      className="inline-flex items-center gap-2 text-ink/25"
      title="Unlock your balances to read this"
    >
      <LockIcon className={size} />
      <span
        className="inline-flex items-center gap-[0.2em]"
        role="img"
        aria-label="Hidden"
      >
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-[0.17em] w-[0.17em] rounded-full bg-current"
          />
        ))}
      </span>
    </span>
  );
}

function ArrowLink({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-ink underline-offset-4 hover:underline"
    >
      {children}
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
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </button>
  );
}

function StatCard({
  label,
  value,
  unit,
  hint,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-3xl bg-surface p-4 sm:p-5">
      <p className="text-[13px] text-ink/55">{label}</p>
      <p className="mt-2.5 flex min-w-0 flex-wrap items-baseline gap-x-2 sm:mt-3">
        <span className="figure min-w-0 break-words text-[26px] text-ink sm:text-[32px]">
          {value}
        </span>
        {unit && <span className="text-[14px] text-ink/50">{unit}</span>}
      </p>
      {hint && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          {hint}
        </div>
      )}
    </div>
  );
}

export function SetupCard() {
  const { accountState, createAccount, busy, protocol, protocolError, error } =
    useCendra();

  // Without a market there is no account to load; the Market card says so.
  if (protocolError !== null) return null;
  if (accountState === "loading") {
    return (
      <div
        className={`${SURFACE} flex items-center gap-3 text-[14px] text-ink/60`}
      >
        <Spinner /> Loading your account...
      </div>
    );
  }
  if (accountState === "none") {
    return (
      <section className={SURFACE}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className={TITLE}>Create your confidential account</h2>
            <p className="mt-1.5 max-w-xl text-[14px] leading-6 text-ink/60">
              You sign a message to create your Viewing Key, then confirm one
              transaction.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void createAccount()}
            disabled={busy || protocol === null}
            className={PILL_DARK}
          >
            {busy ? <Spinner /> : null}
            {busy ? "Creating..." : "Create account"}
          </button>
        </div>
        {error !== null && (
          <p
            role="alert"
            className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-800"
          >
            {error}
          </p>
        )}
      </section>
    );
  }
  return null;
}

export function Notices() {
  const { stuck, walletBalances, abandonStuck, unwrapPending, busy } =
    useCendra();
  return (
    <>
      {stuck !== null ? (
        <div
          className={`${SURFACE} flex flex-wrap items-center justify-between gap-3`}
        >
          <p className="text-[14px] text-ink">
            A previous computation was not settled onchain.
          </p>
          <button
            type="button"
            onClick={abandonStuck}
            className="cursor-pointer text-[13px] font-medium text-ink underline underline-offset-4 hover:no-underline"
          >
            Clear state
          </button>
        </div>
      ) : null}

      {walletBalances !== null && walletBalances.wsol > 0n ? (
        <div
          className={`${SURFACE} flex flex-wrap items-center justify-between gap-3`}
        >
          <p className="text-[14px] text-ink">
            {formatUnits(walletBalances.wsol, SOL_DECIMALS)} wrapped SOL is
            waiting in your wallet.
          </p>
          <button
            type="button"
            onClick={() => void unwrapPending()}
            disabled={busy}
            className="h-10 cursor-pointer rounded-full bg-ink px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-50"
          >
            {busy ? "Unwrapping..." : "Unwrap to SOL"}
          </button>
        </div>
      ) : null}
    </>
  );
}

/** Asks for the signature that lets this browser read the private values. */
function UnlockBanner() {
  const { unlocked, unlock } = useCendra();
  if (unlocked) return null;
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-ink p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand text-ink">
          <LockIcon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
            Unlock your balances
          </h2>
          <p className="mt-1 max-w-xl text-[14px] leading-6 text-white/65">
            Sign a message to read your amounts. It costs no gas.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => void unlock()}
        className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center self-start rounded-full bg-sand px-6 text-[14px] font-medium text-ink transition-colors hover:bg-white sm:self-auto"
      >
        Sign to unlock
      </button>
    </section>
  );
}

/** The three steps of a first visit, ticked from the account's own balances. */
function GetStarted({
  funded,
  working,
  borrowed,
  onSelectTab,
}: {
  funded: boolean;
  working: boolean;
  borrowed: boolean;
  onSelectTab?: ((tab: AppTab) => void) | undefined;
}) {
  if (funded && working && borrowed) return null;
  const steps: Array<{
    done: boolean;
    title: string;
    text: string;
    action: string;
    tab: AppTab;
  }> = [
    {
      done: funded,
      title: "Move funds in",
      text: "Deposit a token to get a private balance.",
      action: "Deposit",
      tab: "deposit",
    },
    {
      done: working,
      title: "Earn or add collateral",
      text: "Supply USDC or add SOL as collateral.",
      action: "Add collateral",
      tab: "collateral",
    },
    {
      done: borrowed,
      title: "Borrow",
      text: "Borrow USDC against collateral.",
      action: "Borrow",
      tab: "borrow",
    },
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <section className={SURFACE}>
      <h2 className={TITLE}>Get started</h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className={`flex flex-col items-start gap-4 rounded-2xl p-4 ${index === current ? "bg-white" : "bg-mist"}`}
          >
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-medium ${
                step.done
                  ? "bg-ink text-white"
                  : index === current
                    ? "bg-ink text-white"
                    : "bg-white text-ink/45"
              }`}
            >
              {step.done ? (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-label="Done"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              ) : (
                index + 1
              )}
            </span>
            <span>
              <span className="block text-[15px] font-medium text-ink">
                {step.title}
              </span>
              <span className="mt-1 block text-[13px] leading-5 text-ink/55">
                {step.text}
              </span>
            </span>
            {index === current && (
              <button
                type="button"
                onClick={() => onSelectTab?.(step.tab)}
                className="mt-auto h-10 cursor-pointer rounded-full bg-ink px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B]"
              >
                {step.action}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Overview({
  onSelectTab,
}: {
  onSelectTab?: ((tab: AppTab) => void) | undefined;
}) {
  const {
    balances,
    price,
    protocol,
    marketMissing,
    lending,
    walletBalances,
    refresh,
    refreshing,
  } = useCendra();
  const now = useNowSeconds();
  const idx = indexesAt(lending, protocol, now);
  const values = balances === null ? null : positionValues(balances, idx);
  const m =
    balances !== null && (protocol !== null || marketMissing) && values !== null
      ? borrowMetrics(
          balances,
          price.price,
          protocol?.ltvBps ?? 0n,
          values.debt,
        )
      : null;
  const health =
    m === null ? null : HEALTH_STYLE[healthOf(m.usedPercent, m.debt)];
  const usdc = (v: bigint) => formatUnits(v, USDC_DECIMALS);
  const sol = (v: bigint) => formatUnits(v, SOL_DECIMALS);
  const go = (tab: AppTab) => () => onSelectTab?.(tab);
  const short = (text: string) => {
    const [whole = "", frac = ""] = text.split(".");
    const kept = frac.slice(0, 4).replace(/0+$/, "");
    return kept ? `${whole}.${kept}` : whole;
  };

  const funded =
    balances !== null &&
    values !== null &&
    balances.freeSol +
      balances.freeUsdc +
      balances.collateralSol +
      values.supply +
      values.debt >
      0n;
  const working =
    balances !== null &&
    values !== null &&
    balances.collateralSol + values.supply > 0n;
  const borrowed = values !== null && values.debt > 0n;

  const noCollateral = balances !== null && balances.collateralSol === 0n;

  return (
    <div className="space-y-3 sm:space-y-4">
      <UnlockBanner />

      {/* Borrowing power and health */}
      <section className="grid gap-8 rounded-3xl bg-sand p-6 text-ink sm:p-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[14px] text-ink/65">Available to borrow</h2>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              title="Refresh onchain state"
              aria-label="Refresh onchain state"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-ink/65 transition-colors hover:bg-ink/10 hover:text-ink disabled:cursor-wait"
            >
              {refreshing ? (
                <Spinner />
              ) : (
                <svg
                  className="h-[18px] w-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
              )}
            </button>
          </div>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
            <span className="figure text-[clamp(2.75rem,7vw,4.25rem)]">
              {m ? usdc(m.available) : <Hidden size="h-8 w-8" />}
            </span>
            <span className="text-[15px] text-ink/60">USDC</span>
          </p>
          <div
            role="progressbar"
            aria-label="Borrowing limit used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={m === null ? 0 : Math.round(m.usedPercent)}
            className="mt-7 h-2.5 overflow-hidden rounded-full bg-ink/10"
          >
            <div
              className="h-full rounded-full bg-ink transition-[width] duration-500"
              style={{
                width: `${m === null ? 0 : Math.max(m.usedPercent, m.debt > 0n ? 2 : 0)}%`,
              }}
            />
          </div>
          <p className="mt-3 text-[14px] text-ink/65">
            {m === null ? (
              "Unlock to see your limit."
            ) : marketMissing ? (
              "Borrowing opens when the market is ready."
            ) : noCollateral ? (
              <>
                Add SOL as collateral to borrow against it.{" "}
                <button
                  type="button"
                  onClick={go("collateral")}
                  className="cursor-pointer font-medium text-ink underline underline-offset-4"
                >
                  Add collateral
                </button>
              </>
            ) : (
              `${m.usedPercent.toFixed(1)}% of your ${usdc(m.limit)} USDC limit is in use.`
            )}
          </p>
        </div>

        <div className="flex flex-col justify-between gap-6 border-t border-ink/15 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div>
            <h2 className="text-[14px] text-ink/65">Health</h2>
            <p className="figure mt-3 flex items-center gap-3 text-[clamp(2rem,4.5vw,3rem)]">
              {health ? (
                <>
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${health.dot}`}
                    aria-hidden="true"
                  />
                  {health.label}
                </>
              ) : (
                <Hidden size="h-7 w-7" />
              )}
            </p>
          </div>
          <p className="text-[14px] text-ink/65">
            {protocol !== null
              ? `Borrow up to ${Number(protocol.ltvBps) / 100}% of your collateral.`
              : ""}
          </p>
        </div>
      </section>

      {/* Private positions */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        <StatCard
          label="Shielded USDC"
          unit="USDC"
          value={balances ? usdc(balances.freeUsdc) : <Hidden />}
          hint={
            <>
              <ArrowLink onClick={go("deposit")}>Deposit</ArrowLink>
              <ArrowLink onClick={go("withdraw")}>Withdraw</ArrowLink>
            </>
          }
        />
        <StatCard
          label="Shielded SOL"
          unit="SOL"
          value={balances ? sol(balances.freeSol) : <Hidden />}
          hint={
            <>
              <ArrowLink onClick={go("deposit")}>Deposit</ArrowLink>
              <ArrowLink onClick={go("collateral")}>
                Use as collateral
              </ArrowLink>
            </>
          }
        />
        <StatCard
          label="Collateral"
          unit="SOL"
          value={balances ? sol(balances.collateralSol) : <Hidden />}
          hint={<ArrowLink onClick={go("collateral")}>Manage</ArrowLink>}
        />
        <StatCard
          label="Supplied"
          unit="USDC"
          value={values ? usdc(values.supply) : <Hidden />}
          hint={<ArrowLink onClick={go("supply")}>Earn</ArrowLink>}
        />
        <StatCard
          label="Debt"
          unit="USDC"
          value={values ? usdc(values.debt) : <Hidden />}
          hint={<ArrowLink onClick={go("borrow")}>Repay</ArrowLink>}
        />
        <StatCard
          label="Borrow limit"
          unit="USDC"
          value={m ? usdc(m.limit) : <Hidden />}
          hint={
            <span className="text-[13px] text-ink/50">
              {protocol !== null
                ? `At ${Number(protocol.ltvBps) / 100}% of collateral value`
                : "From your collateral"}
            </span>
          }
        />
      </div>

      {balances !== null && (
        <GetStarted
          funded={funded}
          working={working}
          borrowed={borrowed}
          onSelectTab={onSelectTab}
        />
      )}

      {/* Public wallet */}
      <section className={SURFACE}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className={TITLE}>Wallet</h2>
          </div>
          <button type="button" onClick={go("deposit")} className={PILL_DARK}>
            Deposit
          </button>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          {(
            [
              ["SOL", walletBalances ? short(sol(walletBalances.sol)) : null],
              [
                "USDC",
                walletBalances ? short(usdc(walletBalances.usdc)) : null,
              ],
            ] as const
          ).map(([symbol, amount]) => (
            <div
              key={symbol}
              className="flex items-center justify-between gap-3 rounded-2xl bg-mist p-4"
            >
              <dt className="flex items-center gap-3 text-[14px] text-ink">
                <TokenLogo symbol={symbol} size={28} />
                {symbol}
              </dt>
              <dd className="figure text-[20px] text-ink">{amount ?? "-"}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

interface MarketItem {
  label: string;
  value: ReactNode;
  hint?: string;
}

function MarketPanel({
  items,
  note,
  status,
}: {
  items: MarketItem[];
  note: string;
  status?: ReactNode;
}) {
  return (
    <section className={SURFACE}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={TITLE}>Market</h2>
        {status}
      </div>
      <dl className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div key={item.label} className="min-w-0 border-t border-ink/10 pt-4">
            <dt className="text-[13px] text-ink/55">{item.label}</dt>
            <dd className="figure mt-2 text-[26px] text-ink">{item.value}</dd>
            {item.hint && (
              <p className="mt-2 text-[12.5px] leading-5 text-ink/50">
                {item.hint}
              </p>
            )}
          </div>
        ))}
      </dl>
      <p className="mt-6 flex items-start gap-2 text-[12.5px] leading-5 text-ink/50">
        <LockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {note}
      </p>
    </section>
  );
}

const ENCRYPTED = (
  <span className="inline-flex items-center gap-2 text-ink/45">
    <LockIcon className="h-5 w-5" />
    <span className="text-[20px] font-medium tracking-[-0.02em]">
      Encrypted
    </span>
  </span>
);

export function MarketCard() {
  const {
    protocol,
    protocolError,
    lending,
    lendingChecked,
    refreshBand,
    busy,
  } = useCendra();
  const now = useNowSeconds();

  if (lending === null || protocol === null) {
    return (
      <section className={SURFACE}>
        <h2 className={TITLE}>Market</h2>
        {protocolError !== null || (lendingChecked && protocol !== null) ? (
          <div className="mt-4 rounded-2xl bg-mist p-4">
            <p className="text-[14px] font-medium text-ink">
              The lending market is being set up
            </p>
            <p className="mt-1 text-[13px] text-ink/55">
              {protocolError !== null
                ? "Deposits, supplying and borrowing open as soon as it is ready."
                : "Supplying and borrowing open as soon as it is ready. Deposits and withdrawals work now."}
            </p>
          </div>
        ) : (
          <p className="mt-4 flex items-center gap-2 text-[14px] text-ink/55">
            <Spinner /> Loading market data...
          </p>
        )}
      </section>
    );
  }

  if (lending.pool.rateSource === RATE_SOURCE_BAND) {
    const [lower, upper] = bandEdgesBps(lending.band);
    const observed = lending.bandObservationSlot > 0;
    const age = Math.max(0, lending.slot - lending.bandObservationSlot);
    const isStale = age > 9000;
    const isNearing = age > 6000;
    const supplyApy =
      (borrowRateBps(protocol.rates, lower) *
        lower *
        (10_000n - protocol.reserveFactorBps)) /
      (10_000n * 10_000n);

    return (
      <MarketPanel
        status={
          observed ? (
            <button
              type="button"
              onClick={() => void refreshBand()}
              disabled={busy}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#2B2B2B] disabled:opacity-50"
            >
              {busy ? <Spinner /> : null}
              Refresh rate curve
            </button>
          ) : null
        }
        items={[
          {
            label: "Utilization",
            value: `${Number(lower) / 100}–${Number(upper) / 100}%`,
            hint: "Shown as a 5% band, not an exact figure.",
          },
          {
            label: "Borrow APR",
            value: formatBps(borrowRateBps(protocol.rates, upper)),
          },
          {
            label: "Supply APY",
            value: formatBps(supplyApy),
          },
          { label: "Total supplied", value: ENCRYPTED },
          { label: "Total borrowed", value: ENCRYPTED },
          {
            label: "Rate curve age",
            value: observed ? (
              <>
                {age.toLocaleString("en-US")}
                <span className="ml-2 text-[14px] font-normal tracking-normal text-ink/50">
                  slots
                </span>
              </>
            ) : (
              "Not observed"
            ),
            hint: isStale
              ? "Paused: the curve is too old. Refresh it to continue."
              : isNearing
                ? "The curve will need a refresh soon."
                : "The curve is current.",
          },
        ]}
        note="Pool totals are encrypted. Only the utilization band and interest indexes are public."
      />
    );
  }

  const idx = indexesAt(lending, protocol, now);
  const s = marketStats(lending, protocol, idx);

  return (
    <MarketPanel
      items={[
        {
          label: "Utilization",
          value: formatBps(s.utilizationBps),
        },
        {
          label: "Borrow APR",
          value: formatBps(s.borrowAprBps),
        },
        {
          label: "Supply APY",
          value: formatBps(s.supplyApyBps),
        },
        { label: "Total supplied", value: ENCRYPTED },
        { label: "Total borrowed", value: ENCRYPTED },
        {
          label: "Max loan to value",
          value: `${Number(protocol.ltvBps) / 100}%`,
        },
      ]}
      note="Pool totals are encrypted. Only the utilization rate and interest indexes are public."
    />
  );
}

export function Dashboard({
  activeTab,
  onSelectTab,
}: {
  activeTab: AppTab;
  onSelectTab?: (tab: AppTab) => void;
}) {
  const { connected } = useWallet();

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="space-y-3 sm:space-y-4">
        <SetupCard />
        <Notices />

        {connected ? (
          <>
            {/* Dashboard: Comprehensive User Wallet Summary with all 7 private positions */}
            {activeTab === "dashboard" && (
              <>
                <Overview onSelectTab={onSelectTab} />
                <MarketCard />
              </>
            )}

            {/* Deposit / Shield */}
            {(activeTab === "deposit" || activeTab === "shield") && (
              <div className="mx-auto w-full max-w-[480px] pt-2">
                <ActionPanel
                  initialTab="deposit"
                  allowedTabs={["deposit", "withdraw"]}
                  title="Shield"
                />
              </div>
            )}

            {/* Withdraw / Unshield */}
            {(activeTab === "withdraw" || activeTab === "unshield") && (
              <div className="mx-auto w-full max-w-[480px] pt-2">
                <ActionPanel
                  initialTab="withdraw"
                  allowedTabs={["deposit", "withdraw"]}
                  title="Shield"
                />
              </div>
            )}

            {/* Collateral */}
            {activeTab === "collateral" && (
              <div className="mx-auto w-full max-w-[480px] pt-2">
                <ActionPanel allowedTabs={["collateral"]} title="Collateral" />
              </div>
            )}

            {/* Borrow & Repay */}
            {activeTab === "borrow" && (
              <div className="mx-auto w-full max-w-[480px] pt-2">
                <ActionPanel
                  initialTab="borrow"
                  allowedTabs={["borrow", "repay"]}
                  title="Borrow & Repay"
                />
              </div>
            )}

            {/* Supply & Earn */}
            {(activeTab === "supply" || activeTab === "earn") && (
              <div className="mx-auto w-full max-w-[480px] pt-2">
                <ActionPanel
                  initialTab="supply"
                  allowedTabs={["supply", "unsupply"]}
                  title="Earn"
                />
              </div>
            )}

            {/* Activity */}
            {activeTab === "activity" && (
              <div className="w-full">
                <ActivityPanel />
              </div>
            )}

            {/* Liquidations */}
            {activeTab === "liquidations" && (
              <div className="w-full">
                <LiquidationsPanel />
              </div>
            )}

            {/* Privacy */}
            {activeTab === "privacy" && (
              <div className="w-full">
                <PrivacyPanel />
              </div>
            )}
          </>
        ) : (
          <ActivityPanel />
        )}
      </div>
    </div>
  );
}

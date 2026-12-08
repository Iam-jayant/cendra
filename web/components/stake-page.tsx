"use client";

import "../lib/polyfill.ts";
import "@solana/wallet-adapter-react-ui/styles.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ConnectionProvider,
  WalletProvider,
  useConnection,
  useWallet,
} from "@solana/wallet-adapter-react";
import {
  WalletModalProvider,
  useWalletModal,
} from "@solana/wallet-adapter-react-ui";
import { PublicKey } from "@solana/web3.js";
import { CendraLockup } from "./brand-logo.tsx";
import { Footer } from "./landing/footer.tsx";
import { LINKS } from "./landing/links.ts";
import { rpcUrl } from "../lib/config.ts";
import {
  DEFAULT_TERM_ID,
  LOCK_TERMS,
  STAKE_TOKEN,
  STAKING_TREASURY,
  fetchOnChainStakeState,
  formatTokenAmount,
  formatUsd,
  getLockTerm,
  lockStakeTokens,
  parseStakeAmount,
  termReward,
  termTicket,
  unlockDate,
  type LockTerm,
  type OnChainStakeState,
  type StakeDeposit,
} from "../lib/staking.ts";

const SYMBOL = STAKE_TOKEN.symbol;
const CARD = "rounded-3xl bg-surface p-5 sm:p-7";
const DARK_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#2B2B2B] disabled:cursor-not-allowed disabled:opacity-40";

const STEPS = [
  {
    title: `Lock ${SYMBOL}`,
    text: "Pick a term (7 to 360 days) and an amount. Your tokens transfer to the staking treasury with an on-chain lock memo.",
  },
  {
    title: "Preview your ticket",
    text: "Longer locks pay a higher term yield: from 3.5% for 7 days up to 180% for 360 days.",
  },
  {
    title: "Track on-chain",
    text: "Every lock is recorded on Solana with your wallet, term, unlock timestamp, and transaction signature.",
  },
  {
    title: "Unlock",
    text: "When the term ends, your principal and earned rewards are distributed to your wallet.",
  },
];

const FAQ = [
  {
    q: "Where do rewards come from?",
    a: "From revenue of the Cendra lending market: the share of borrower interest the protocol keeps, allocated to term-lock stakers.",
  },
  {
    q: "How is the term reward calculated?",
    a: "Each lock pays a term yield based on commitment length (3.5% for 7d, 15% for 30d, 45% for 90d, 90% for 180d, 180% for 360d) on top of your locked principal.",
  },
  {
    q: "Can I leave before the term ends?",
    a: "No. Your tokens remain locked until the unlock date recorded on-chain. Choose a term you are comfortable with.",
  },
  {
    q: "How are my locks verified?",
    a: "Each lock sends an SPL TransferChecked instruction together with a cendra-stake memo to the staking treasury, so anyone can verify it on Solana Explorer or Solscan.",
  },
  {
    q: "What are the risks?",
    a: "The token price can fall while your tokens are locked, and smart contracts or treasury operations carry inherent on-chain risk.",
  },
];

const LOCAL_CACHE_PREFIX = "cendra_stake_cache_";

function readCachedDeposits(wallet: string): StakeDeposit[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_CACHE_PREFIX}${wallet}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StakeDeposit[]) : [];
  } catch {
    return [];
  }
}

function writeCachedDeposit(wallet: string, deposit: StakeDeposit) {
  if (typeof window === "undefined") return;
  try {
    const prev = readCachedDeposits(wallet);
    if (prev.some((d) => d.signature === deposit.signature)) return;
    localStorage.setItem(
      `${LOCAL_CACHE_PREFIX}${wallet}`,
      JSON.stringify([deposit, ...prev].slice(0, 50)),
    );
  } catch {
    /* ignore storage quota errors */
  }
}

/** The connected wallet's balance of the staking token; null if unknown. */
function useTokenBalance(refreshKey: number): number | null {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [balance, setBalance] = useState<{
    owner: string;
    amount: number;
  } | null>(null);

  useEffect(() => {
    if (publicKey === null || STAKE_TOKEN.mint === "") return;
    let cancelled = false;
    void connection
      .getParsedTokenAccountsByOwner(publicKey, {
        mint: new PublicKey(STAKE_TOKEN.mint),
      })
      .then(({ value }) => {
        const amount = value.reduce(
          (sum, a) =>
            sum + (a.account.data.parsed.info.tokenAmount.uiAmount ?? 0),
          0,
        );
        if (!cancelled) setBalance({ owner: publicKey.toBase58(), amount });
      })
      .catch(() => {
        if (!cancelled) setBalance({ owner: publicKey.toBase58(), amount: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, [connection, publicKey, refreshKey]);

  return balance !== null && balance.owner === publicKey?.toBase58()
    ? balance.amount
    : null;
}

const format = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 2 });

function ConnectButton({ label }: { label: string }) {
  const { publicKey, disconnect, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  if (publicKey !== null) {
    const key = publicKey.toBase58();
    return (
      <button
        type="button"
        onClick={() => void disconnect()}
        title="Disconnect"
        className="inline-flex h-11 cursor-pointer items-center rounded-full bg-surface px-5 font-mono text-[13px] text-ink"
      >
        {key.slice(0, 4)}…{key.slice(-4)}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setVisible(true)}
      disabled={connecting}
      className={DARK_BUTTON}
    >
      {connecting ? "Connecting…" : label}
    </button>
  );
}

function TermCard({
  term,
  selected,
  samplePrincipal,
  onSelect,
}: {
  term: LockTerm;
  selected: boolean;
  samplePrincipal: number;
  onSelect: () => void;
}) {
  const unlock = termTicket(samplePrincipal, term.apyPercent);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`cursor-pointer rounded-2xl p-3.5 text-left transition-colors ${
        selected ? "bg-ink text-white" : "bg-mist text-ink hover:bg-sand"
      }`}
    >
      <span className="block text-[12px] opacity-60">{term.days} days</span>
      <span className="figure mt-1.5 block text-[22px] sm:text-[24px]">
        {term.apyPercent}% APY
      </span>
      <span className="mt-1.5 block text-[11.5px] tabular-nums opacity-65">
        {formatTokenAmount(unlock)} at unlock
      </span>
    </button>
  );
}

function LockDesk({
  refreshKey,
  onDeposited,
}: {
  refreshKey: number;
  onDeposited: (deposit: StakeDeposit) => void;
}) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const balance = useTokenBalance(refreshKey);
  const [termId, setTermId] = useState<string>(DEFAULT_TERM_ID);
  const [text, setText] = useState("");
  const [priceUsd, setPriceUsd] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    signature: string;
    explorer: string;
  } | null>(null);

  const term = getLockTerm(termId);
  const principal = parseStakeAmount(text);
  const reward = termReward(principal, term.apyPercent);
  const ticket = termTicket(principal, term.apyPercent);
  const ticketUsd = priceUsd !== null ? ticket * priceUsd : 0;
  const tooMuch = balance !== null && principal > balance;
  const ends = unlockDate(term.days).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const deskConfigured =
    STAKE_TOKEN.mint !== "" && STAKING_TREASURY !== "";

  useEffect(() => {
    if (STAKE_TOKEN.dexscreenerPair === "") return;
    let cancelled = false;
    void fetch(
      `https://api.dexscreener.com/latest/dex/pairs/solana/${encodeURIComponent(STAKE_TOKEN.dexscreenerPair)}`,
    )
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            pair?: { priceUsd?: string };
            pairs?: { priceUsd?: string }[];
          } | null,
        ) => {
          if (!data || cancelled) return;
          const raw = data.pair?.priceUsd ?? data.pairs?.[0]?.priceUsd;
          const n = raw ? Number(raw) : NaN;
          if (Number.isFinite(n)) setPriceUsd(n);
        },
      )
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const previewRows = useMemo(
    () =>
      LOCK_TERMS.map((t) => {
        const sample = principal > 0 ? principal : 1000;
        const r = termReward(sample, t.apyPercent);
        const tk = termTicket(sample, t.apyPercent);
        return {
          term: t,
          reward: r,
          ticket: tk,
          usd: priceUsd !== null ? tk * priceUsd : 0,
        };
      }),
    [principal, priceUsd],
  );

  const canLock =
    publicKey !== null &&
    signTransaction !== undefined &&
    deskConfigured &&
    principal > 0 &&
    !tooMuch &&
    !busy;

  async function handleLock() {
    if (!publicKey || !signTransaction || !canLock) return;
    setBusy(true);
    setError(null);
    setReceipt(null);
    try {
      const res = await lockStakeTokens({
        connection,
        publicKey,
        signTransaction,
        mintAddress: STAKE_TOKEN.mint,
        treasuryAddress: STAKING_TREASURY,
        amountText: text,
        term,
      });
      writeCachedDeposit(publicKey.toBase58(), res.deposit);
      setReceipt({ signature: res.signature, explorer: res.explorer });
      setText("");
      onDeposited(res.deposit);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  let ctaLabel = `Lock ${SYMBOL}`;
  if (busy) ctaLabel = "Locking…";
  else if (!deskConfigured) ctaLabel = "Treasury & mint pending";
  else if (principal <= 0) ctaLabel = "Enter an amount";
  else if (tooMuch) ctaLabel = "More than your balance";

  return (
    <section className={CARD}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
          Lock desk
        </h2>
        <span className="text-[12.5px] text-ink/50">
          {principal > 0 ? "Live preview" : "Previewing 1,000 " + SYMBOL}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {LOCK_TERMS.map((t) => (
          <TermCard
            key={t.id}
            term={t}
            selected={t.id === term.id}
            samplePrincipal={principal > 0 ? principal : 1000}
            onSelect={() => setTermId(t.id)}
          />
        ))}
      </div>

      <div className="mt-4 rounded-2xl bg-mist p-4">
        <div className="flex items-center justify-between text-[13px] text-ink/55">
          <label htmlFor="stake-amount">Amount</label>
          <span>
            Wallet:{" "}
            {publicKey === null
              ? "—"
              : balance === null
                ? STAKE_TOKEN.mint === ""
                  ? `0 ${SYMBOL}`
                  : "…"
                : `${format(balance)} ${SYMBOL}`}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <input
            id="stake-amount"
            inputMode="decimal"
            placeholder="0"
            value={text}
            onChange={(e) => {
              const next = e.target.value;
              if (/^\d*\.?\d{0,6}$/.test(next)) setText(next);
            }}
            className="figure min-w-0 flex-1 bg-transparent text-[32px] text-ink outline-none placeholder:text-ink/25"
          />
          <span className="text-[14px] text-ink/60">{SYMBOL}</span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex gap-2">
            {[
              ["25%", 0.25],
              ["50%", 0.5],
              ["Max", 1],
            ].map(([label, share]) => (
              <button
                key={label}
                type="button"
                disabled={balance === null || balance <= 0}
                onClick={() =>
                  setText(String(+((balance ?? 0) * Number(share)).toFixed(6)))
                }
                className="cursor-pointer rounded-full bg-surface px-3 py-1 text-[12px] text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                {label}
              </button>
            ))}
          </div>
          {priceUsd !== null && principal > 0 && (
            <span className="text-[12.5px] tabular-nums text-ink/55">
              {formatUsd(principal * priceUsd)}
            </span>
          )}
        </div>
      </div>

      {/* Term Comparison Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl bg-mist/60">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-ink/10 text-ink/50">
            <tr>
              <th className="px-3 py-2.5 font-normal">Term</th>
              <th className="px-3 py-2.5 font-normal">APY</th>
              <th className="px-3 py-2.5 font-normal">Reward</th>
              <th className="px-3 py-2.5 font-normal">You receive</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/5">
            {previewRows.map((row) => {
              const active = row.term.id === term.id;
              return (
                <tr
                  key={row.term.id}
                  onClick={() => setTermId(row.term.id)}
                  className={`cursor-pointer transition-colors ${
                    active
                      ? "bg-sand font-medium text-ink"
                      : "text-ink/70 hover:bg-mist"
                  }`}
                >
                  <td className="px-3 py-2.5 tabular-nums">
                    {row.term.days} days
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {row.term.apyPercent}%
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    +{formatTokenAmount(row.reward)}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {formatTokenAmount(row.ticket)}
                    {row.usd > 0 && (
                      <span className="ml-2 text-ink/45">
                        {formatUsd(row.usd)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-mist p-4 sm:grid-cols-4">
        <div>
          <dt className="text-[12px] text-ink/50">Term</dt>
          <dd className="figure mt-1 text-[16px] text-ink">{term.days}d</dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink/50">APY</dt>
          <dd className="figure mt-1 text-[16px] text-ink">
            {term.apyPercent}%
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink/50">Reward</dt>
          <dd className="figure mt-1 text-[16px] text-ink">
            +{formatTokenAmount(reward)}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink/50">Ticket</dt>
          <dd className="figure mt-1 text-[16px] text-ink">
            {formatTokenAmount(ticket)}
            {ticketUsd > 0 && (
              <span className="block text-[11px] font-normal text-ink/45">
                {formatUsd(ticketUsd)}
              </span>
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex justify-between px-1 text-[13px] text-ink/55">
        <span>Unlocks on</span>
        <span className="text-ink">{ends}</span>
      </div>

      <div className="mt-4">
        {publicKey === null ? (
          <div className="grid">
            <ConnectButton label="Connect to stake" />
          </div>
        ) : (
          <button
            type="button"
            disabled={!canLock}
            onClick={() => void handleLock()}
            title={
              !deskConfigured
                ? "Set NEXT_PUBLIC_CENDRA_MINT and NEXT_PUBLIC_STAKING_TREASURY to enable live locks"
                : undefined
            }
            className={`${DARK_BUTTON} w-full`}
          >
            {ctaLabel}
          </button>
        )}
      </div>

      {error && (
        <p className="mt-3 text-[13px] text-red-700" role="alert">
          {error}
        </p>
      )}
      {receipt && (
        <p className="mt-3 text-[13px] text-ink/70">
          Locked on-chain.{" "}
          <a
            href={receipt.explorer}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-ink underline underline-offset-4"
          >
            View transaction
          </a>
        </p>
      )}

      <p className="mt-3 text-[12px] leading-5 text-ink/45">
        ${SYMBOL} transfers to the staking treasury with an on-chain lock memo.
        Rewards are distributed after unlock.
      </p>
    </section>
  );
}

function Positions({
  stakeState,
  loading,
}: {
  stakeState: OnChainStakeState;
  loading: boolean;
}) {
  const { publicKey } = useWallet();
  const lockedTotal = stakeState.positions.reduce(
    (sum, p) => sum + p.amountUi,
    0,
  );
  const rewardTotal = stakeState.positions.reduce(
    (sum, p) => sum + termReward(p.amountUi, p.apyPercent),
    0,
  );

  return (
    <section className={CARD}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
          Active positions
        </h2>
        <span className="text-[12.5px] tabular-nums text-ink/50">
          Deposits {stakeState.depositCount}
          {loading ? " · …" : ""}
        </span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-mist p-4">
          <dt className="text-[13px] text-ink/55">Locked</dt>
          <dd className="figure mt-2 text-[22px] text-ink">
            {publicKey === null
              ? "—"
              : `${formatTokenAmount(lockedTotal)} ${SYMBOL}`}
          </dd>
        </div>
        <div className="rounded-2xl bg-mist p-4">
          <dt className="text-[13px] text-ink/55">Term rewards</dt>
          <dd className="figure mt-2 text-[22px] text-ink">
            {publicKey === null
              ? "—"
              : `+${formatTokenAmount(rewardTotal)} ${SYMBOL}`}
          </dd>
        </div>
      </dl>

      {publicKey === null ? (
        <p className="mt-5 text-[14px] leading-6 text-ink/55">
          Connect a wallet to see your locks. Transfers to the treasury are
          recorded here after confirmation.
        </p>
      ) : stakeState.positions.length === 0 ? (
        <p className="mt-5 text-[14px] leading-6 text-ink/55">
          No locks yet for this wallet. Pick a term and lock ${SYMBOL} on the
          desk.
        </p>
      ) : (
        <ul className="mt-5 space-y-2.5">
          {stakeState.positions.map((p) => (
            <li
              key={p.signature}
              className="rounded-2xl bg-mist px-4 py-3 text-[13.5px]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="figure font-medium text-ink">
                  {formatTokenAmount(p.amountUi)} {SYMBOL}
                </span>
                <span className="text-ink/55">
                  {p.termDays}d · {p.apyPercent}% APY
                </span>
              </div>
              <p className="mt-1 text-[12.5px] text-ink/50">
                Unlock{" "}
                {new Date(p.unlockAt).toLocaleString("en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
              <a
                href={`https://solscan.io/tx/${p.signature}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-block max-w-full truncate font-mono text-[11px] text-ink/45 underline-offset-2 hover:text-ink hover:underline"
              >
                {p.signature}
              </a>
            </li>
          ))}
        </ul>
      )}

      {STAKING_TREASURY !== "" && (
        <p className="mt-5 break-all font-mono text-[11.5px] text-ink/45">
          Treasury {STAKING_TREASURY}
        </p>
      )}
    </section>
  );
}

function Content() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [copied, setCopied] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadingState, setLoadingState] = useState(false);
  const [stakeState, setStakeState] = useState<OnChainStakeState>({
    totalStaked: 0,
    depositCount: 0,
    stakersCount: 0,
    positions: [],
  });
  const { mint, dexscreenerPair: pair } = STAKE_TOKEN;

  const reloadState = useCallback(async () => {
    setLoadingState(true);
    try {
      const walletAddr = publicKey ? publicKey.toBase58() : null;
      const onChain = await fetchOnChainStakeState({
        connection,
        mintAddress: mint,
        treasuryAddress: STAKING_TREASURY,
        walletAddress: walletAddr,
      });
      if (walletAddr) {
        const cached = readCachedDeposits(walletAddr);
        const seen = new Set(onChain.positions.map((p) => p.signature));
        const merged = [
          ...onChain.positions,
          ...cached.filter((c) => !seen.has(c.signature)),
        ];
        onChain.positions = merged;
      }
      setStakeState(onChain);
    } catch {
      /* keep last known state */
    } finally {
      setLoadingState(false);
    }
  }, [connection, mint, publicKey]);

  useEffect(() => {
    void reloadState();
  }, [reloadState, refreshKey]);

  const stats = [
    [
      "Total staked",
      stakeState.totalStaked > 0
        ? `${formatTokenAmount(stakeState.totalStaked)} ${SYMBOL}`
        : `0 ${SYMBOL}`,
    ],
    ["Stakers", String(stakeState.stakersCount)],
    ["Lock terms", `${LOCK_TERMS.length} (7d–360d)`],
    ["Max yield", "180% APY"],
  ];

  return (
    <div className="min-h-dvh bg-page font-app-sans text-ink antialiased">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <Link href="/" aria-label="Cendra home">
          <CendraLockup />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/app"
            className="hidden h-11 items-center rounded-full px-4 text-[14px] font-medium text-ink hover:bg-surface sm:inline-flex"
          >
            Launch app
          </Link>
          <ConnectButton label="Connect wallet" />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
        <section className="py-10 sm:py-14">
          <p className="text-[14px] text-ink/55">{SYMBOL} staking</p>
          <h1 className="mt-3 max-w-2xl text-[clamp(2.5rem,6vw,4rem)] font-medium leading-[1.04] tracking-[-0.035em]">
            Lock {SYMBOL}. Share the revenue.
          </h1>
          <p className="mt-4 max-w-xl text-[16px] leading-7 text-ink/60">
            Lock for 7, 30, 90, 180, or 360 days and earn up to 180% term yield
            from Cendra lending market revenue.
          </p>
          {mint !== "" && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(mint).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  });
                }}
                className="max-w-full cursor-pointer truncate rounded-full bg-surface px-4 py-2 font-mono text-[12px] text-ink/70"
              >
                {copied ? "Copied" : `Mint ${mint}`}
              </button>
              {pair !== "" && (
                <a
                  href={`https://dexscreener.com/solana/${encodeURIComponent(pair)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[14px] font-medium underline underline-offset-4"
                >
                  DexScreener
                </a>
              )}
            </div>
          )}
        </section>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-sand p-5">
              <dt className="text-[13px] text-ink/60">{label}</dt>
              <dd className="figure mt-2 text-[24px] text-ink sm:text-[26px]">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <LockDesk
            refreshKey={refreshKey}
            onDeposited={() => setRefreshKey((k) => k + 1)}
          />
          <Positions stakeState={stakeState} loading={loadingState} />
        </div>

        <section className="mt-14">
          <h2 className="text-[28px] font-semibold tracking-[-0.025em]">
            How locking works
          </h2>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className={CARD}>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-5 text-[16px] font-semibold">{step.title}</h3>
                <p className="mt-2 text-[13.5px] leading-6 text-ink/60">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {pair !== "" && (
          <section className="mt-14">
            <h2 className="text-[28px] font-semibold tracking-[-0.025em]">
              Market
            </h2>
            <iframe
              title={`${SYMBOL} price chart`}
              src={`https://dexscreener.com/solana/${encodeURIComponent(pair)}?embed=1&theme=light&trades=0&info=0`}
              className="mt-5 h-[460px] w-full rounded-3xl border-0 bg-surface"
              loading="lazy"
            />
          </section>
        )}

        <section className="mt-14">
          <h2 className="text-[28px] font-semibold tracking-[-0.025em]">
            Questions
          </h2>
          <div className="mt-5 divide-y divide-ink/10 rounded-3xl bg-surface">
            {FAQ.map((f) => (
              <details key={f.q} className="px-5 py-4 sm:px-7">
                <summary className="cursor-pointer list-none text-[15px] font-medium">
                  {f.q}
                </summary>
                <p className="mt-2 max-w-2xl text-[14px] leading-6 text-ink/60">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <p className="mt-8 text-center text-[12px] text-ink/45">
          Follow updates on{" "}
          <a
            className="underline"
            href={LINKS.x}
            target="_blank"
            rel="noopener noreferrer"
          >
            X
          </a>{" "}
          and{" "}
          <a
            className="underline"
            href={LINKS.telegram}
            target="_blank"
            rel="noopener noreferrer"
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

export function StakePage() {
  return (
    <ConnectionProvider endpoint={rpcUrl()}>
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>
          <Content />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

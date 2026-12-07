"use client";

import "../lib/polyfill.ts";
import "@solana/wallet-adapter-react-ui/styles.css";
import { useEffect, useState } from "react";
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
  LOCK_TERMS,
  STAKE_TOKEN,
  STAKING_PROGRAM_READY,
  unlockDate,
  type LockTerm,
} from "../lib/staking.ts";

const SYMBOL = STAKE_TOKEN.symbol;
const CARD = "rounded-3xl bg-surface p-5 sm:p-7";
const DARK_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#2B2B2B] disabled:cursor-not-allowed disabled:opacity-40";

const STEPS = [
  {
    title: `Lock ${SYMBOL}`,
    text: "Pick a term and an amount. Your tokens stay locked until the term ends.",
  },
  {
    title: "Earn a share",
    text: "Revenue deposited into the reward pool is split by weighted stake. Longer locks weigh more.",
  },
  {
    title: "Claim rewards",
    text: "Your share builds up while you stay locked.",
  },
  {
    title: "Unlock",
    text: "When the term ends, withdraw your tokens to your wallet.",
  },
];

const FAQ = [
  {
    q: "Where do rewards come from?",
    a: "From revenue of the Cendra lending market: the share of borrower interest the protocol keeps. Rewards exist only when that revenue is deposited into the reward pool.",
  },
  {
    q: "Is there a fixed APY?",
    a: "No. There is no promised rate. What you receive depends on the revenue deposited and on your share of all weighted stake, so it can be small or zero.",
  },
  {
    q: "What does the weight mean?",
    a: "It sets your share per token. A 180-day lock counts twice as much as a 30-day lock of the same size.",
  },
  {
    q: "Can I leave before the term ends?",
    a: "No. Choose a term you are comfortable with.",
  },
  {
    q: "What are the risks?",
    a: "The token price can fall while your tokens are locked, rewards are not guaranteed, and smart contracts can have bugs.",
  },
];

/** The connected wallet's balance of the staking token; null if unknown. */
function useTokenBalance(): number | null {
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
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [connection, publicKey]);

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
  onSelect,
}: {
  term: LockTerm;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`cursor-pointer rounded-2xl p-4 text-left transition-colors ${
        selected ? "bg-ink text-white" : "bg-mist text-ink hover:bg-sand"
      }`}
    >
      <span className="block text-[13px] opacity-60">{term.days} days</span>
      <span className="figure mt-2 block text-[28px]">{term.weight}×</span>
      <span className="mt-1 block text-[12.5px] opacity-60">{term.note}</span>
    </button>
  );
}

function LockDesk() {
  const { publicKey } = useWallet();
  const balance = useTokenBalance();
  const [term, setTerm] = useState<LockTerm>(LOCK_TERMS[0] as LockTerm);
  const [text, setText] = useState("");
  const amount = Number(text) || 0;
  const tooMuch = balance !== null && amount > balance;
  const ends = unlockDate(term.days).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <section className={CARD}>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
        Pick a term
      </h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {LOCK_TERMS.map((t) => (
          <TermCard
            key={t.days}
            term={t}
            selected={t.days === term.days}
            onSelect={() => setTerm(t)}
          />
        ))}
      </div>

      <div className="mt-4 rounded-2xl bg-mist p-4">
        <div className="flex items-center justify-between text-[13px] text-ink/55">
          <label htmlFor="stake-amount">Amount</label>
          <span>
            Wallet: {balance === null ? "—" : `${format(balance)} ${SYMBOL}`}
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
        <div className="mt-2 flex gap-2">
          {[
            ["25%", 0.25],
            ["50%", 0.5],
            ["Max", 1],
          ].map(([label, share]) => (
            <button
              key={label}
              type="button"
              disabled={balance === null || balance === 0}
              onClick={() =>
                setText(String(+((balance ?? 0) * Number(share)).toFixed(6)))
              }
              className="cursor-pointer rounded-full bg-surface px-3 py-1 text-[12px] text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <dl className="mt-4 divide-y divide-ink/10 text-[14px]">
        {[
          ["Lock period", `${term.days} days`],
          ["Unlocks on", ends],
          ["Reward weight", `${term.weight}×`],
          ["Weighted stake", amount > 0 ? format(amount * term.weight) : "—"],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between py-3">
            <dt className="text-ink/55">{label}</dt>
            <dd className="text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3">
        {publicKey === null ? (
          <div className="grid">
            <ConnectButton label="Connect to stake" />
          </div>
        ) : (
          // Stays off until the staking program and its transactions exist.
          <button
            type="button"
            disabled={!STAKING_PROGRAM_READY || amount <= 0 || tooMuch}
            className={`${DARK_BUTTON} w-full`}
          >
            {!STAKING_PROGRAM_READY
              ? "Staking is not open yet"
              : tooMuch
                ? "More than your balance"
                : `Lock ${SYMBOL}`}
          </button>
        )}
      </div>
    </section>
  );
}

function Positions() {
  const { publicKey } = useWallet();
  return (
    <section className={CARD}>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
        Your positions
      </h2>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        {["Locked", "Claimable rewards"].map((label) => (
          <div key={label} className="rounded-2xl bg-mist p-4">
            <dt className="text-[13px] text-ink/55">{label}</dt>
            <dd className="figure mt-2 text-[24px] text-ink">—</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-[14px] leading-6 text-ink/55">
        {publicKey === null
          ? "Connect a wallet to see your locks."
          : "No locks yet."}
      </p>
    </section>
  );
}

function Content() {
  const [copied, setCopied] = useState(false);
  const { mint, dexscreenerPair: pair } = STAKE_TOKEN;
  const stats = [
    ["Total staked", "—"],
    ["Stakers", "—"],
    ["Lock terms", String(LOCK_TERMS.length)],
    ["Rewards from", "Revenue"],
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
            Lock for 30, 90 or 180 days and receive a share of what the Cendra
            lending market earns. No fixed rate and no promised return.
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
              <dd className="figure mt-2 text-[26px] text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <LockDesk />
          <Positions />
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

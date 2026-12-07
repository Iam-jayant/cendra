// Staking settings. Public values only; set the NEXT_PUBLIC_* ones in the
// hosting environment, then redeploy.

/** The /stake page exists only when this is "true". */
export const STAKING_ENABLED =
  process.env.NEXT_PUBLIC_STAKING_ENABLED === "true";

export const STAKE_TOKEN = {
  symbol: "CENDRA",
  /** SPL mint address. Empty until the token exists. */
  mint: process.env.NEXT_PUBLIC_CENDRA_MINT?.trim() ?? "",
  /** DexScreener pair address on Solana; turns the chart on. */
  dexscreenerPair: process.env.NEXT_PUBLIC_CENDRA_PAIR?.trim() ?? "",
};

/**
 * The staking program is not built yet, so every staking action stays off.
 * Turn this on only together with the program and its transactions.
 */
export const STAKING_PROGRAM_READY = false;

export interface LockTerm {
  days: number;
  /** Share of rewards per token, relative to the shortest lock. */
  weight: number;
  note: string;
}

/** Longer locks earn a larger share of the same reward pool. */
export const LOCK_TERMS: readonly LockTerm[] = [
  { days: 30, weight: 1, note: "Shortest commitment" },
  { days: 90, weight: 1.5, note: "Balanced" },
  { days: 180, weight: 2, note: "Largest share" },
];

/** The date a lock of `days` started now would end. */
export function unlockDate(days: number, from: Date = new Date()): Date {
  return new Date(from.getTime() + days * 86_400_000);
}

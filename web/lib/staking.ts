// Staking settings, term math, and on-chain SPL TransferChecked + Memo lock flow.
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { explorerTx } from "./config.ts";

/** The /stake page is archived as a draft until token launch. */
export const STAKING_ENABLED = false;
// Re-enable at launch: process.env.NEXT_PUBLIC_STAKING_ENABLED === "true"

export const STAKE_TOKEN = {
  symbol: "CENDRA",
  /** SPL mint address. Empty until the token exists. */
  mint: process.env.NEXT_PUBLIC_CENDRA_MINT?.trim() ?? "",
  /** DexScreener pair address on Solana; turns the chart on. */
  dexscreenerPair: process.env.NEXT_PUBLIC_CENDRA_PAIR?.trim() ?? "",
};

/** Solana wallet that receives term-lock deposits. */
export const STAKING_TREASURY =
  process.env.NEXT_PUBLIC_STAKING_TREASURY?.trim() ?? "";

const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
);
const TOKEN_2022_PROGRAM_ID = new PublicKey(
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
);
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
);
const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
);
const MEMO_PREFIX = "cendra-stake:v1:";

export interface LockTerm {
  id: string;
  days: number;
  /** Yield paid at unlock for this lock, as a percent of principal. */
  apyPercent: number;
  /** Share of rewards per token, relative to 30d base. */
  weight: number;
  note: string;
}

export const LOCK_TERMS: readonly LockTerm[] = [
  { id: "7d", days: 7, apyPercent: 3.5, weight: 0.5, note: "Quick lock" },
  { id: "30d", days: 30, apyPercent: 15, weight: 1, note: "Standard" },
  { id: "90d", days: 90, apyPercent: 45, weight: 1.5, note: "Balanced" },
  { id: "180d", days: 180, apyPercent: 90, weight: 2, note: "Extended" },
  { id: "360d", days: 360, apyPercent: 180, weight: 3, note: "Max yield" },
] as const;

export const DEFAULT_TERM_ID = "30d";

export interface StakeDeposit {
  signature: string;
  wallet: string;
  amountUi: number;
  termId: string;
  termDays: number;
  apyPercent: number;
  depositedAt: string;
  unlockAt: string;
  mint: string;
  treasury: string;
}

export interface OnChainStakeState {
  totalStaked: number;
  depositCount: number;
  stakersCount: number;
  positions: StakeDeposit[];
}

export function getLockTerm(id: string): LockTerm {
  return (
    LOCK_TERMS.find((t) => t.id === id) ??
    LOCK_TERMS.find((t) => t.id === DEFAULT_TERM_ID) ??
    LOCK_TERMS[0]!
  );
}

export function parseStakeAmount(raw: string): number {
  const n = Number(String(raw).replace(/,/g, "").trim());
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

/** Term reward paid at unlock. */
export function termReward(principal: number, apyPercent: number): number {
  if (principal <= 0) return 0;
  return (principal * apyPercent) / 100;
}

export function termTicket(principal: number, apyPercent: number): number {
  return principal + termReward(principal, apyPercent);
}

/** The date a lock of `days` started now would end. */
export function unlockDate(days: number, from: Date = new Date()): Date {
  return new Date(from.getTime() + days * 86_400_000);
}

export function formatTokenAmount(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "0.00";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatUsd(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "$0.00";
  if (n < 0.01) {
    return `$${n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    })}`;
  }
  return `$${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function encodeStakeMemo(termId: string, days: number): string {
  return `${MEMO_PREFIX}${termId}:${days}`;
}

export function parseStakeMemo(
  raw: string,
): { termId: string; days: number; apyPercent: number } | null {
  const text = raw.trim();
  if (!text.startsWith(MEMO_PREFIX)) return null;
  const rest = text.slice(MEMO_PREFIX.length);
  const [termId, daysStr] = rest.split(":");
  const days = Number(daysStr);
  if (!termId || !Number.isFinite(days)) return null;
  const term = LOCK_TERMS.find((t) => t.id === termId && t.days === days);
  if (!term) return null;
  return { termId: term.id, days: term.days, apyPercent: term.apyPercent };
}

function deriveAta(
  owner: PublicKey,
  mint: PublicKey,
  tokenProgram: PublicKey,
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgram.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  )[0];
}

function toRawAmount(amountStr: string, decimals: number): bigint {
  const cleaned = amountStr.replace(/,/g, "").trim();
  const [whole = "0", frac = ""] = cleaned.split(".");
  const padded = (frac + "0".repeat(decimals)).slice(0, decimals);
  const digits = `${whole.replace(/\D/g, "") || "0"}${padded}`;
  return BigInt(digits);
}

function writeU64LE(value: bigint): Uint8Array {
  const out = new Uint8Array(8);
  let v = value;
  for (let i = 0; i < 8; i += 1) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

async function resolveTokenProgramAndDecimals(
  connection: Connection,
  mint: PublicKey,
): Promise<{ tokenProgram: PublicKey; decimals: number }> {
  const info = await connection.getParsedAccountInfo(mint, "confirmed");
  if (!info.value) {
    throw new Error("Staking token mint not found on chain.");
  }
  const tokenProgram = info.value.owner.equals(TOKEN_2022_PROGRAM_ID)
    ? TOKEN_2022_PROGRAM_ID
    : TOKEN_PROGRAM_ID;
  const parsed = info.value.data as {
    parsed?: { info?: { decimals?: number } };
  };
  const decimals = parsed?.parsed?.info?.decimals;
  if (typeof decimals !== "number") {
    throw new Error("Could not read token decimals.");
  }
  return { tokenProgram, decimals };
}

/**
 * Locks tokens by sending an SPL TransferChecked + Memo transaction to the
 * configured staking treasury.
 */
export async function lockStakeTokens(params: {
  connection: Connection;
  publicKey: PublicKey;
  signTransaction: <T extends Transaction>(tx: T) => Promise<T>;
  mintAddress: string;
  treasuryAddress: string;
  amountText: string;
  term: LockTerm;
}): Promise<{ signature: string; explorer: string; deposit: StakeDeposit }> {
  const {
    connection,
    publicKey,
    signTransaction,
    mintAddress,
    treasuryAddress,
    amountText,
    term,
  } = params;

  const mint = new PublicKey(mintAddress);
  const treasury = new PublicKey(treasuryAddress);
  const { tokenProgram, decimals } = await resolveTokenProgramAndDecimals(
    connection,
    mint,
  );

  const amountRaw = toRawAmount(amountText, decimals);
  if (amountRaw <= 0n) {
    throw new Error("Enter a positive amount.");
  }

  const fromAta = deriveAta(publicKey, mint, tokenProgram);
  const toAta = deriveAta(treasury, mint, tokenProgram);

  const ixs: TransactionInstruction[] = [];
  const destInfo = await connection.getAccountInfo(toAta, "confirmed");
  if (!destInfo) {
    ixs.push(
      new TransactionInstruction({
        programId: ASSOCIATED_TOKEN_PROGRAM_ID,
        keys: [
          { pubkey: publicKey, isSigner: true, isWritable: true },
          { pubkey: toAta, isSigner: false, isWritable: true },
          { pubkey: treasury, isSigner: false, isWritable: false },
          { pubkey: mint, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          { pubkey: tokenProgram, isSigner: false, isWritable: false },
        ],
        data: Buffer.from([1]), // CreateIdempotent
      }),
    );
  }

  // SPL Token TransferChecked (tag = 12, u64 LE amount, u8 decimals)
  const transferData = new Uint8Array(10);
  transferData[0] = 12;
  transferData.set(writeU64LE(amountRaw), 1);
  transferData[9] = decimals;

  ixs.push(
    new TransactionInstruction({
      programId: tokenProgram,
      keys: [
        { pubkey: fromAta, isSigner: false, isWritable: true },
        { pubkey: mint, isSigner: false, isWritable: false },
        { pubkey: toAta, isSigner: false, isWritable: true },
        { pubkey: publicKey, isSigner: true, isWritable: false },
      ],
      data: Buffer.from(transferData),
    }),
    new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [{ pubkey: publicKey, isSigner: true, isWritable: false }],
      data: Buffer.from(encodeStakeMemo(term.id, term.days), "utf8"),
    }),
  );

  const tx = new Transaction().add(...ixs);
  tx.feePayer = publicKey;
  tx.recentBlockhash = (
    await connection.getLatestBlockhash("confirmed")
  ).blockhash;

  const signed = await signTransaction(tx);
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    skipPreflight: false,
    preflightCommitment: "confirmed",
  });
  await connection.confirmTransaction(signature, "confirmed");

  const now = new Date();
  const deposit: StakeDeposit = {
    signature,
    wallet: publicKey.toBase58(),
    amountUi: parseStakeAmount(amountText),
    termId: term.id,
    termDays: term.days,
    apyPercent: term.apyPercent,
    depositedAt: now.toISOString(),
    unlockAt: unlockDate(term.days, now).toISOString(),
    mint: mint.toBase58(),
    treasury: treasury.toBase58(),
  };

  return {
    signature,
    explorer: explorerTx(signature),
    deposit,
  };
}

/**
 * Reads treasury staking totals and lock positions from on-chain SPL transfers
 * tagged with `cendra-stake:v1:` memos.
 */
export async function fetchOnChainStakeState(params: {
  connection: Connection;
  mintAddress: string;
  treasuryAddress: string;
  walletAddress: string | null;
}): Promise<OnChainStakeState> {
  const { connection, mintAddress, treasuryAddress, walletAddress } = params;
  if (!mintAddress || !treasuryAddress) {
    return {
      totalStaked: 0,
      depositCount: 0,
      stakersCount: 0,
      positions: [],
    };
  }

  const mint = new PublicKey(mintAddress);
  const treasury = new PublicKey(treasuryAddress);
  const { tokenProgram } = await resolveTokenProgramAndDecimals(
    connection,
    mint,
  );
  const treasuryAta = deriveAta(treasury, mint, tokenProgram);

  const [balRes, sigs] = await Promise.all([
    connection.getTokenAccountBalance(treasuryAta, "confirmed").catch(() => null),
    connection
      .getSignaturesForAddress(treasuryAta, { limit: 40 }, "confirmed")
      .catch(() => []),
  ]);

  const totalStaked =
    typeof balRes?.value?.uiAmount === "number" ? balRes.value.uiAmount : 0;

  const validSigs = sigs.filter((s) => s.err === null).map((s) => s.signature);
  if (validSigs.length === 0) {
    return {
      totalStaked,
      depositCount: 0,
      stakersCount: 0,
      positions: [],
    };
  }

  const txs = await connection
    .getParsedTransactions(validSigs, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    })
    .catch(() => []);

  const allDeposits: StakeDeposit[] = [];
  const stakers = new Set<string>();

  for (let i = 0; i < txs.length; i += 1) {
    const tx = txs[i];
    const sig = validSigs[i];
    if (!tx || !sig) continue;

    let memoInfo: { termId: string; days: number; apyPercent: number } | null =
      null;
    let amountUi = 0;
    let sender = "";

    for (const ix of tx.transaction.message.instructions) {
      if ("parsed" in ix) {
        if (ix.program === "spl-memo" && typeof ix.parsed === "string") {
          memoInfo = parseStakeMemo(ix.parsed);
        }
        if (
          (ix.program === "spl-token" || ix.program === "spl-token-2022") &&
          ix.parsed &&
          typeof ix.parsed === "object"
        ) {
          const p = ix.parsed as {
            type?: string;
            info?: {
              authority?: string;
              source?: string;
              destination?: string;
              tokenAmount?: { uiAmount?: number };
            };
          };
          if (
            (p.type === "transferChecked" || p.type === "transfer") &&
            p.info?.destination === treasuryAta.toBase58()
          ) {
            sender = p.info.authority ?? "";
            amountUi = Number(p.info.tokenAmount?.uiAmount ?? 0);
          }
        }
      }
    }

    if (!memoInfo || !sender || amountUi <= 0) continue;
    stakers.add(sender);
    const ts = tx.blockTime ? tx.blockTime * 1000 : Date.now();
    const depositedAt = new Date(ts);
    allDeposits.push({
      signature: sig,
      wallet: sender,
      amountUi,
      termId: memoInfo.termId,
      termDays: memoInfo.days,
      apyPercent: memoInfo.apyPercent,
      depositedAt: depositedAt.toISOString(),
      unlockAt: unlockDate(memoInfo.days, depositedAt).toISOString(),
      mint: mint.toBase58(),
      treasury: treasury.toBase58(),
    });
  }

  const positions = walletAddress
    ? allDeposits.filter((d) => d.wallet === walletAddress)
    : [];

  return {
    totalStaked,
    depositCount: allDeposits.length,
    stakersCount: stakers.size,
    positions,
  };
}


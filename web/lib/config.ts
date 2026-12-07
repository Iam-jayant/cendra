// Public configuration of the Cendra deployment. No secrets live here.
import { PublicKey } from "@solana/web3.js";

export const NETWORK = "mainnet";
export const NETWORK_LABEL = "Solana";
// Program, market and keys below are updated after each deployment.
export const PROGRAM_ID = new PublicKey(
  "AWEGaPVJwaCkrzraWNxGQDtH2k6NdUYL8xJDBAkLakUn",
);
export const MARKET_ADDRESS = new PublicKey(
  "Du5ZWegZJj1RvpZ2GHVNgsy2MXAhiThpP3AHWRkJEEGr",
);
export const USDC_MINT = new PublicKey(
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
);
export const WSOL_MINT = new PublicKey(
  "So11111111111111111111111111111111111111112",
);
/** Arcium cluster offset. */
export const CLUSTER_OFFSET = 2026;

// Keyless and usable from a browser (api.mainnet-beta.solana.com refuses
// browser requests). Set NEXT_PUBLIC_RPC_URL to your own provider in production.
export const DEFAULT_RPC_URL = "https://solana-rpc.publicnode.com";
export const SOL_DECIMALS = 9;
export const USDC_DECIMALS = 6;
/** Used when the Pyth price account cannot be read: 150 USDC per SOL. */
export const FALLBACK_SOL_PRICE = 150_000_000n;
/** Compute-unit limit of every transaction that queues an MPC computation. */
export const QUEUE_COMPUTE_UNITS = 600_000;
/** SOL kept in the wallet for fees and token account rent when using Max. */
export const SOL_FEE_RESERVE = 10_000_000n;

/** The RPC endpoint: NEXT_PUBLIC_RPC_URL when set, else the default RPC. */
export function rpcUrl(): string {
  // Dot access so Next.js inlines the value into the browser bundle.
  const fromEnv = process.env.NEXT_PUBLIC_RPC_URL;
  return fromEnv !== undefined && fromEnv.trim() !== ""
    ? fromEnv.trim()
    : DEFAULT_RPC_URL;
}

export function explorerTx(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}`;
}

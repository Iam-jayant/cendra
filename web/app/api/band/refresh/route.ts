import { NextRequest, NextResponse } from "next/server";
import {
  Connection,
  Keypair,
  ComputeBudgetProgram,
  Transaction,
} from "@solana/web3.js";
import { AnchorProvider, Program } from "@anchor-lang/core";
import {
  buildUpdatePoolBandInstruction,
  derivePoolStatePda,
  derivePoolCounterPda,
  deriveIntentPda,
} from "@cendrahq/sdk";
import bs58 from "bs58";
import cendraIdl from "@/lib/idl/cendra.json";
import {
  fetchAccount,
  type MarketAccount,
  type AssetStateAccount,
  type OperationCounterAccount,
  type IntentAccount,
} from "@/lib/chain";
import {
  PROGRAM_ID,
  MARKET_ADDRESS,
  CLUSTER_OFFSET,
  QUEUE_COMPUTE_UNITS,
  rpcUrl,
} from "@/lib/config";

// The keeper pays for band refreshes. Its key comes from the server environment
// only (BAND_KEEPER_KEY: a JSON byte array or a base58 string) and is never
// stored in the code.
function getKeeperKeypair(): Keypair {
  const envKey = process.env.BAND_KEEPER_KEY;
  if (!envKey) throw new Error("BAND_KEEPER_KEY is not set.");
  try {
    if (envKey.startsWith("[")) {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(envKey)));
    }
    return Keypair.fromSecretKey(bs58.decode(envKey));
  } catch {
    throw new Error("BAND_KEEPER_KEY is not a valid secret key.");
  }
}

// This route is public (the app calls it with ?force=1) and every refresh
// queues an MPC computation that the keeper pays for. Two limits keep a script
// from draining the keeper: a forced refresh is ignored while the band is
// younger than FORCE_MIN_AGE_SLOTS, and one server instance runs at most one
// attempt per ATTEMPT_COOLDOWN_MS.
const FORCE_MIN_AGE_SLOTS = 100;
const ATTEMPT_COOLDOWN_MS = 20_000;
let lastAttemptAt = 0;

async function handleRefresh(req: NextRequest) {
  try {
    const now = Date.now();
    if (now - lastAttemptAt < ATTEMPT_COOLDOWN_MS) {
      return NextResponse.json(
        {
          success: true,
          refreshed: false,
          message: "A refresh was just attempted. Try again shortly.",
        },
        { status: 429, headers: { "Retry-After": "20" } },
      );
    }
    lastAttemptAt = now;

    const force =
      req.nextUrl.searchParams.get("force") === "true" ||
      req.nextUrl.searchParams.get("force") === "1";

    const connection = new Connection(rpcUrl(), "confirmed");
    const keeper = getKeeperKeypair();
    const dummyWallet = {
      publicKey: keeper.publicKey,
      signTransaction: async (tx: Transaction) => {
        tx.sign(keeper);
        return tx;
      },
      signAllTransactions: async (txs: Transaction[]) => {
        txs.forEach((tx) => tx.sign(keeper));
        return txs;
      },
    };
    // The wallet only needs to sign with the keeper key.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const provider = new AnchorProvider(connection, dummyWallet as any, {
      commitment: "confirmed",
    });

    const idlCopy = { ...cendraIdl, address: PROGRAM_ID.toBase58() };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const program = new Program(idlCopy as any, provider);

    const marketAcc = await fetchAccount<MarketAccount>(
      program,
      "market",
      MARKET_ADDRESS,
    );
    if (!marketAcc) throw new Error("Market account not found");
    const assetStateKey = marketAcc.assetState;
    const poolStateKey = derivePoolStatePda(PROGRAM_ID, MARKET_ADDRESS);

    const assetAcc = await fetchAccount<AssetStateAccount>(
      program,
      "assetState",
      assetStateKey,
    );
    if (!assetAcc) throw new Error("AssetState account not found");

    const currentSlot = await connection.getSlot("confirmed");
    const observedSlot = Number(
      assetAcc.utilizationObservationSlot?.toString() ?? 0,
    );
    const maxAge = Number(assetAcc.rates?.bandMaxAgeSlots?.toString() ?? 9000);
    const age = currentSlot - observedSlot;

    // Refresh if age exceeds 2,500 slots (~17 minutes) or if force requested
    const shouldRefresh = (force && age > FORCE_MIN_AGE_SLOTS) || age > 2500;

    if (!shouldRefresh) {
      return NextResponse.json({
        success: true,
        refreshed: false,
        message: "Utilization band is fresh",
        currentSlot,
        observedSlot,
        age,
        maxAge,
      });
    }

    const poolCounter = derivePoolCounterPda(PROGRAM_ID, poolStateKey);
    const counter = await fetchAccount<OperationCounterAccount>(
      program,
      "operationCounter",
      poolCounter,
    );
    const sequence = BigInt(counter?.nextSequence?.toString() ?? 0);
    const offset = BigInt(Math.floor(Math.random() * 2 ** 48));

    const ix = await buildUpdatePoolBandInstruction({
      program,
      payer: keeper.publicKey,
      market: MARKET_ADDRESS,
      assetState: assetStateKey,
      poolState: poolStateKey,
      sequence,
      computationOffset: offset,
      clusterOffset: CLUSTER_OFFSET,
    });

    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash("confirmed");
    const tx = new Transaction({
      feePayer: keeper.publicKey,
      blockhash,
      lastValidBlockHeight,
    });
    tx.add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: QUEUE_COMPUTE_UNITS }),
      ix,
    );
    tx.sign(keeper);

    const signature = await connection.sendRawTransaction(tx.serialize(), {
      preflightCommitment: "confirmed",
      maxRetries: 5,
    });

    // Await Arcium MPC callback up to 12 seconds
    const intentKey = deriveIntentPda(PROGRAM_ID, poolStateKey, sequence);
    let finalStatus = "queued";
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const intentAcc = await fetchAccount<IntentAccount>(
        program,
        "operationIntent",
        intentKey,
      );
      if (intentAcc?.status) {
        finalStatus = Object.keys(intentAcc.status)[0] ?? "unknown";
        if (finalStatus === "applied") break;
      }
    }

    return NextResponse.json({
      success: true,
      refreshed: true,
      signature,
      status: finalStatus,
      ageBefore: age,
      currentSlot,
      observedSlotBefore: observedSlot,
      keeper: keeper.publicKey.toBase58(),
    });
  } catch (err) {
    console.error("[Band Refresh API] Error:", err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleRefresh(req);
}

export async function POST(req: NextRequest) {
  return handleRefresh(req);
}

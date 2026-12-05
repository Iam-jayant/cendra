/**
 * `init_comp_def`: the consolidated computation definition initializer, which
 * is the only initializer in the slim mainnet build.
 *
 * Proves on localnet that:
 *   1. a comp def account belonging to another circuit is rejected, so the
 *      caller cannot attach one circuit's signature to another's address;
 *   2. every circuit of the confidential path registers through the one
 *      instruction, accepts its circuit upload, and records the length of its
 *      own build artifact;
 *   3. a circuit cannot be registered twice.
 *
 * The file sorts first, so the files that follow run their computations
 * against the definitions registered here.
 */
import * as anchor from "@anchor-lang/core";
import { Program } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import {
  getArciumAccountBaseSeed,
  getArciumProgram,
  getArciumProgramId,
  getCircuitState,
  getCompDefAccOffset,
  getLookupTableAddress,
  getMXEAccAddress,
  uploadCircuit,
} from "@arcium-hq/client";
import { expect } from "chai";
import * as fs from "fs";
import { Cendra } from "../target/types/cendra";

/** `[circuit, CompDefCircuit variant]`. */
const CIRCUITS = [
  ["init_pool_state", "initPoolState"],
  ["init_position_state", "initPositionState"],
  ["shield_credit", "shieldCredit"],
  ["unshield", "unshield"],
  ["rotate_position_key", "rotatePositionKey"],
  ["lend_op", "lendOp"],
  ["disclose_position", "disclosePosition"],
  ["pool_op", "poolOp"],
  ["position_private", "positionPrivate"],
  ["liquidate_pool", "liquidatePool"],
  ["pool_band", "poolBand"],
] as const;

describe("Cendra: consolidated computation definition registration", () => {
  anchor.setProvider(anchor.AnchorProvider.env());
  const program = anchor.workspace.Cendra as Program<Cendra>;
  const provider = anchor.getProvider() as anchor.AnchorProvider;
  const connection = provider.connection;
  // uploadCircuit creates each raw circuit account and resizes it right away,
  // so every send must wait for confirmation, not just for processing.
  const confirmed = new anchor.AnchorProvider(connection, provider.wallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const arcium = getArciumProgram(provider).account as any;

  const compDefAddress = (circuit: string): PublicKey =>
    PublicKey.findProgramAddressSync(
      [
        getArciumAccountBaseSeed("ComputationDefinitionAccount"),
        program.programId.toBuffer(),
        getCompDefAccOffset(circuit),
      ],
      getArciumProgramId(),
    )[0];

  async function register(
    variant: string,
    compDefAccount: PublicKey,
  ): Promise<string> {
    const mxeAccount = getMXEAccAddress(program.programId);
    const mxe = await arcium.mxeAccount.fetch(mxeAccount);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const methods = program.methods as any;
    return methods
      .initCompDef({ [variant]: {} })
      .accounts({
        compDefAccount,
        payer: provider.wallet.publicKey,
        mxeAccount,
        addressLookupTable: getLookupTableAddress(
          program.programId,
          mxe.lutOffsetSlot,
        ),
      })
      .rpc({ commitment: "confirmed" });
  }

  async function rejection(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      const logs = (error as { logs?: string[] }).logs ?? [];
      return `${String(error)}\n${logs.join("\n")}`;
    }
    throw new Error("expected the transaction to be rejected");
  }

  it("rejects another circuit's comp def account", async function () {
    const other = compDefAddress("pool_band");
    if (await connection.getAccountInfo(other)) this.skip();
    const message = await rejection(register("poolOp", other));
    // The Arcium program derives the address from the selected offset.
    expect(message).to.match(/ConstraintSeeds|seeds constraint was violated/);
    expect(await connection.getAccountInfo(other)).to.equal(null);
    expect(await connection.getAccountInfo(compDefAddress("pool_op"))).to.equal(
      null,
    );
  });

  for (const [circuit, variant] of CIRCUITS) {
    it(`registers ${circuit} through init_comp_def`, async () => {
      const address = compDefAddress(circuit);
      // A rerun on the same validator resumes an interrupted upload.
      if (!(await connection.getAccountInfo(address))) {
        await register(variant, address);
      }

      const bytes = fs.readFileSync(`build/${circuit}.arcis`);
      await uploadCircuit(
        confirmed,
        circuit,
        program.programId,
        bytes,
        false,
        40,
      );

      const account = await arcium.computationDefinitionAccount.fetch(
        address,
        "confirmed",
      );
      expect(account.definition.circuitLen).to.equal(bytes.length);
      expect(getCircuitState(account.circuitSource)).to.equal(
        "OnchainFinalized",
      );
    });
  }

  it("refuses to register a circuit twice", async () => {
    const message = await rejection(
      register("poolOp", compDefAddress("pool_op")),
    );
    expect(message).to.match(/already in use/);
  });
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  compDefInitializer,
  type InitCompDefBuilder,
} from "../bench/program.ts";

const programSource = readFileSync(
  new URL("../../../programs/walnut/src/lib.rs", import.meta.url),
  "utf8",
).replace(/\r\n/g, "\n");

/** `[variant, descriptor struct, circuit]` of every `register_comp_def` arm. */
const arms = [
  ...programSource.matchAll(
    /CompDefCircuit::(\w+) =>\s*\{?\s*register!\(\s*(\w+),\s*"([a-z_]+)"/g,
  ),
].map((m) => [m[1]!, m[2]!, m[3]!] as const);

const enumBody = /pub enum CompDefCircuit \{\n([\s\S]*?)\n\}/.exec(
  programSource,
)![1]!;
const variants = [...enumBody.matchAll(/^ {4}(\w+),/gm)].map((m) => m[1]!);

const builder = {} as InitCompDefBuilder;

test("every consolidated arm pairs a circuit with its own descriptor", () => {
  assert.equal(arms.length, 11);
  assert.deepEqual(
    arms.map(([variant]) => variant),
    variants,
  );
  const annotated = new Map(
    [
      ...programSource.matchAll(
        /#\[init_computation_definition_accounts\("([a-z_]+)", payer\)\]\n#\[derive\(Accounts\)\]\npub struct (\w+)</g,
      ),
    ].map((m) => [m[2]!, m[1]!]),
  );
  for (const [variant, descriptor, circuit] of arms) {
    // The URL and hash come from the name, the signature from the descriptor.
    assert.equal(annotated.get(descriptor), circuit, descriptor);
    assert.equal(variant.replace(/(?<!^)[A-Z]/g, "_$&").toLowerCase(), circuit);
  }
});

test("the slim IDL registers each circuit through initCompDef", () => {
  for (const [variant, , circuit] of arms) {
    const calls: unknown[] = [];
    const methods = {
      initCompDef(arg: unknown) {
        calls.push(arg);
        return builder;
      },
    };
    assert.equal(
      compDefInitializer(methods, circuit, "initUnusedCompDef"),
      builder,
    );
    const key = variant[0]!.toLowerCase() + variant.slice(1);
    assert.deepEqual(calls, [{ [key]: {} }]);
  }
});

test("a per-circuit initializer is preferred when the IDL has it", () => {
  const calls: string[] = [];
  const methods = {
    initPoolOpCompDef() {
      calls.push("perCircuit");
      return builder;
    },
    initCompDef() {
      calls.push("consolidated");
      return builder;
    },
  };
  compDefInitializer(methods, "pool_op", "initPoolOpCompDef");
  assert.deepEqual(calls, ["perCircuit"]);
});

test("an IDL with neither initializer is reported", () => {
  assert.equal(
    compDefInitializer({}, "pool_op", "initPoolOpCompDef"),
    undefined,
  );
});

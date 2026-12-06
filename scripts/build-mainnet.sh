#!/usr/bin/env bash
# Builds the mainnet artifacts: the size-optimized program with only the
# confidential path, its IDL, and the circuit files to publish as a GitHub
# Release. Builds only; deploys nothing and sends no transaction.
#
# Usage (Linux or WSL2, from anywhere):
#   scripts/build-mainnet.sh              full build, including circuits
#   scripts/build-mainnet.sh --skip-circuits
#                                         reuse build/*.arcis and *.hash
#
# The program embeds each circuit's SHA-256, so publish the files from the same
# run that produced the program. See docs/MAINNET_DEPLOY.md.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"

CIRCUITS=(init_pool_state init_position_state shield_credit unshield
  rotate_position_key lend_op disclose_position pool_op position_private
  liquidate_pool pool_band)
FEATURES=offchain-circuits,no-log-ix-name
OUT=artifacts/mainnet
TARGET="$(realpath -m "${CARGO_TARGET_DIR:-target}")"

# Compiler settings of the program build (the unstable -Z flags need the
# bootstrap opt-in on the platform-tools compiler):
#   location-detail=none        drop panic file and line strings
#   fmt-debug=none              drop `{:?}` formatting; native ProgramError
#                               names are blank in logs, error numbers remain
#   inline-max-stacksize=256    with link-time optimization, do not inline
#                               functions with large frames; without this,
#                               eight functions exceed the 4096-byte SBF stack
#   --icf=all                   linker folds identical functions into one
FLAGS="-Zlocation-detail=none -Zfmt-debug=none -Cllvm-args=--inline-max-stacksize=256 -Clink-arg=--icf=all"

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

if [ "${1:-}" != "--skip-circuits" ]; then
  echo "== circuits =="
  arcium build --skip-program
fi
for c in "${CIRCUITS[@]}"; do
  [ -f "build/$c.arcis" ] && [ -f "build/$c.hash" ] ||
    fail "missing build/$c.arcis or .hash"
  # build/<name>.hash is a JSON byte array of the file's SHA-256.
  want=$(node -e 'process.stdout.write(Buffer.from(JSON.parse(require("fs").readFileSync(process.argv[1]))).toString("hex"))' "build/$c.hash")
  got=$(sha256sum "build/$c.arcis" | cut -d' ' -f1)
  [ "$want" = "$got" ] || fail "stale hash for $c; rebuild circuits"
done
mkdir -p "$OUT/circuits"

echo "== program (opt-level z, link-time optimization, features: $FEATURES) =="
# Cargo silently skips link-time optimization while the crate also builds as a
# Rust library ("lib"), which tests and the IDL build use. So build from a copy
# of the workspace whose crate type is "cdylib" only. The copy has a fresh
# target directory, so every function is compiled and every warning is printed.
WORK="$TARGET/mainnet-workspace"
rm -rf "$WORK"
mkdir -p "$WORK/encrypted-ixs"
cp Cargo.toml Cargo.lock rust-toolchain.toml "$WORK/"
cp -R programs "$WORK/"
cp -R encrypted-ixs/Cargo.toml encrypted-ixs/src "$WORK/encrypted-ixs/"
ln -s "$ROOT/build" "$WORK/build"
sed -i 's/^crate-type = .*/crate-type = ["cdylib"]/' "$WORK/programs/cendra/Cargo.toml"

LOG="$ROOT/$OUT/program-build.log"
if ! (
  cd "$WORK/programs/cendra"
  CARGO_TARGET_DIR="$WORK/target" CARGO_PROFILE_RELEASE_OPT_LEVEL=z \
    RUSTC_BOOTSTRAP=1 RUSTFLAGS="$FLAGS" \
    cargo build-sbf --no-default-features --features "$FEATURES" -- --locked -v
) >"$LOG" 2>&1; then
  tail -40 "$LOG" >&2
  fail "program build failed; full log: $LOG"
fi
grep -E 'Running .*--crate-name cendra ' "$LOG" | grep -q -- '-C lto=fat' ||
  fail "link-time optimization was not applied; see $LOG"
# The compiler exits 0 on a stack overflow, which corrupts memory at runtime.
if grep -qE 'Stack offset|overwrites values in the frame' "$LOG"; then
  grep -E 'Stack offset|overwrites values in the frame' "$LOG" |
    cut -c1-240 | sort -u | head -20 >&2
  fail "stack frame over the SBF limit; do not deploy this build. Log: $LOG"
fi
cp "$WORK/target/deploy/cendra.so" "$OUT/cendra.so"
mkdir -p "$TARGET/deploy"
cp "$OUT/cendra.so" "$TARGET/deploy/cendra.so"
rm -rf "$WORK"

echo "== IDL =="
anchor idl build -p cendra -o "$OUT/cendra.full.json"
node scripts/filter-idl.mjs "$OUT/cendra.full.json" "$OUT/cendra.json"
rm "$OUT/cendra.full.json"

for c in "${CIRCUITS[@]}"; do cp "build/$c.arcis" "$OUT/circuits/"; done
(cd "$OUT/circuits" && sha256sum ./*.arcis >SHA256SUMS)

bytes=$(stat -c %s "$OUT/cendra.so")
echo "== done =="
echo "program: $OUT/cendra.so ($bytes bytes)"
# The program data account holds the program plus a 45-byte loader header.
echo "mainnet program rent:"
solana rent "$((bytes + 45))" -um || echo "(mainnet RPC unreachable)"
echo "circuits to publish: $OUT/circuits/"
echo "deploy scripts need the slim IDL: CENDRA_IDL=$OUT/cendra.json"
echo "NOTE: $TARGET/deploy/cendra.so is now the mainnet build. Run 'arcium build'"
echo "again before any devnet or localnet work."

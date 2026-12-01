# Mainnet Deployment Cost (Solana L1)

Rent is from `solana rent -um` on 2026-11-28. Program sizes are measured from
builds of this repository (Solana CLI 3.1.10). The deployment plan is in
[`MAINNET_DEPLOY.md`](MAINNET_DEPLOY.md).

Almost all of this SOL is a **refundable rent deposit**. Only transaction fees,
about 0.05–0.1 SOL, are actually spent.

## Summary (slim build, off-chain circuits)

| Item                                                 | SOL            |
| ---------------------------------------------------- | -------------- |
| Program data (`walnut.so`, 1,471,048 bytes)          | 7.47           |
| Deploy buffer (the first deploy reuses its SOL)      | 0 extra        |
| 11 circuits, hosted on GitHub Releases               | 0              |
| Comp def, MXE, market, pool and treasury accounts    | about 0.1      |
| Fees and operating reserve                           | about 1        |
| **Locked after deploy**                              | **about 8.6**  |
| **Peak needed during the first deploy**              | **about 8.6**  |

Arcium's per-computation fees on mainnet are not included. Confirm them with
Arcium.

## Program size

| Build                                                           | Bytes     | Rent (SOL) |
| --------------------------------------------------------------- | --------- | ---------- |
| Full program, default settings (devnet build)                   | 3,074,656 | about 15.6 |
| Slim, default settings                                          | 2,138,248 | 10.86      |
| Slim, `opt-level = "z"`, no logs, `location-detail=none`        | 1,684,552 | 8.56       |
| **Mainnet build**: the above plus the changes in the next table | 1,471,048 | **7.47**   |

| Change                                              | Effect on the final binary                    |
| --------------------------------------------------- | --------------------------------------------- |
| Link-time optimization, with stack-limited inlining | about 196,000 bytes smaller                   |
| `-Zfmt-debug=none`                                  | 14,112 bytes smaller                          |
| One `init_comp_def` instead of 11 initializers      | 3,336 bytes smaller                           |
| Removing `anchor-spl`'s `token_2022` feature        | not possible: Anchor's constraints need it    |
| `cargo-build-sbf --lto`                             | not possible: the build fails on a dependency |

- **Link-time optimization was not running before.** `lto = "fat"` is set in the
  workspace, but Cargo skips it while the crate also builds as a Rust library.
  The mainnet build script builds a copy with the `cdylib` crate type only.
- **It needs `--inline-max-stacksize=256`.** Without it, eight functions exceed
  the 4,096-byte SBF stack frame. The script fails on any stack warning.
- **The 11 initializers cost little.** Their account checks are identical, so
  link-time optimization already merges them into one function.
- **`token_2022` costs little too.** Link-time optimization drops the code that
  is not used.

Most of what remains is Anchor's generated account validation. Going much lower
means removing validation or changing the account layouts that clients use.

## Circuits

Hosting the circuits off-chain avoids about 27 SOL of rent for 5,351,977 bytes.

| Circuit               | Bytes     | Used for                    |
| --------------------- | --------- | --------------------------- |
| `liquidate_pool`      | 1,199,157 | Private liquidation         |
| `pool_op`             | 1,019,852 | Private supply and borrow   |
| `pool_band`           | 697,195   | Utilization band (interest) |
| `lend_op`             | 601,238   | Health check                |
| `position_private`    | 500,625   | Private collateral changes  |
| `shield_credit`       | 334,870   | Deposit                     |
| `unshield`            | 304,778   | Withdrawal                  |
| `rotate_position_key` | 288,935   | Viewing Key rotation        |
| `disclose_position`   | 288,681   | Selective disclosure        |
| `init_pool_state`     | 63,475    | Encrypted pool setup        |
| `init_position_state` | 53,171    | Encrypted position setup    |

## Buffer and upgrades

On the first deploy the loader returns the buffer's SOL to the payer before it
funds the program data account, so the wallet needs the program rent once, plus
fees. Measured on a local validator: the 1,471,048-byte program deployed from a
wallet holding 1.02 times its rent. An upgrade does need a temporary buffer of
about the program rent. `arcium-client 0.16.0` checks the upgrade authority
through the upgradeable loader, so loader v4 is not an option.

## Treasury

- Keep at least **$10 USDC** in the treasury USDC account. The mainnet mint is
  `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`.

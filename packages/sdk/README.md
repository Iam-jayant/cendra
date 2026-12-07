# @cendrahq/sdk

TypeScript client SDK for [Cendra](https://cendrahq.vercel.app), confidential lending on Solana with [Arcium](https://arcium.com) multi-party computation.

> Early release. The program has not been externally audited, and the API and program addresses can change between versions.

## Install

```bash
npm install @cendrahq/sdk
```

## What is inside

- **Encryption and Viewing Keys:** encrypt amounts, derive Viewing Keys and decrypt your own position.
- **Instruction builders:** supply, borrow, repay, withdraw, collateral, health check and disclosure.
- **Addresses:** PDA helpers for the market, pool, positions and Arcium accounts.
- **Tracking:** follow a queued computation to its callback and read typed outcomes.
- **Oracle:** Pyth price feed helpers.

The program id is always passed in by the caller; the SDK does not hardcode one.

```ts
import { deriveOutputNonce } from "@cendrahq/sdk";
import { PublicKey } from "@solana/web3.js";

const position = new PublicKey("11111111111111111111111111111111");
const nonce = await deriveOutputNonce(position, 0);
```

## Links

- [Source](https://github.com/Iam-jayant/cendra/tree/v2/packages/sdk)
- [Documentation](https://github.com/Iam-jayant/cendra/tree/v2/docs)
- [X](https://x.com/cendrahq) · [Telegram](https://t.me/cendrahq)

## License

MIT

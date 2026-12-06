# Cendra maths

The rules the pool follows, with worked numbers. Everything here mirrors the code:
the Rust program (`programs/cendra/src/math`), the TypeScript reference model
(`packages/reference-model`) and the circuits (`encrypted-ixs`). The two
implementations replay the same test vectors, so these formulas are the ones the
tests check.

Parameters below are the **launch values**. All of them are governed and change
only through the timelock.

| Symbol | Meaning                                                       | Launch value |
| :----- | :------------------------------------------------------------ | :----------- |
| $u$    | pool utilization, $\text{debt} / (\text{cash} + \text{debt})$ | live         |
| $u^*$  | optimal utilization (the kink)                                | 80%          |
| $r_0$  | base borrow rate                                              | 0%           |
| $s_1$  | slope below the kink                                          | 4%           |
| $s_2$  | slope above the kink                                          | 75%          |
| $f$    | reserve factor (share of interest kept by the protocol)       | 10%          |
| LTV    | maximum borrow against collateral                             | 50%          |
| LT     | liquidation threshold                                         | 65%          |
| $b$    | liquidation bonus                                             | 5%           |
| $c$    | close factor (share of debt repayable per liquidation)        | 50%          |

## 1. Fixed-point numbers

On chain there are no floats. Rates are in basis points (1 bp = 0.01%), interest
indexes are integers scaled by $10^9$, and per-second rates are scaled by
$\text{WAD} = 10^{18}$. Every rounding goes against the user: **debt rounds up,
supply rounds down**, so the pool can never owe more than it holds.

## 2. Utilization and bands

$$u = \frac{D}{C + D}$$

where $D$ is total debt and $C$ is cash in the pool. Totals are encrypted, so the
program publishes only a **band**: $u$ rounded down to a 5% step, 20 bands in all.

$$ \text{band}(u) = #{,k \in {1,\dots,19} : u \ge 5% \cdot k,}, \qquad
[\,l,\,h\,] = [\,5\% \cdot \text{band},\; 5\% \cdot (\text{band}+1)\,]$$

An observer who sees the band learns at most $\log_2 20 \approx 4.3$ bits about
the pool per refresh, and nothing about any single position or transaction size.

## 3. Borrow rate (kinked)

$$

r(u) =
\begin{cases}
r_0 + \left\lceil \dfrac{s_1 \, u}{u^_} \right\rceil & u \le u^_ \\[2ex]
r_0 + s_1 + \left\lceil \dfrac{s_2\,(u - u^_)}{1 - u^_} \right\rceil & u > u^*
\end{cases}

$$

capped at 1000% a year. Worked values at launch parameters:

| Utilization $u$ | Borrow APR $r(u)$ |
| --: | --: |
| 25% | 1.25% |
| 50% | 2.50% |
| 80% | 4.00% |
| 90% | 41.50% |
| 100% | 79.00% |

Below the kink borrowing is cheap. Above it the rate climbs steeply, which
pulls utilization back down and keeps cash available for withdrawals.

## 4. Interest accrues through indexes

Nobody's balance is rewritten as time passes. Each account stores **shares**, and a
global index converts shares to dollars. The per-second rate is

$$ \rho(r) = \left\lceil \frac{r \cdot \text{WAD}}{10^4 \cdot 31{,}536{,}000} \right\rceil $$

and the borrow index after $\Delta$ seconds is

$$ I_b(t+\Delta) = I_b(t) + \left\lceil \frac{I_b(t)\,\rho\,\Delta}{\text{WAD}} \right\rceil $$

It never decreases and does not change when $\Delta = 0$. Converting shares:

$$ \text{debt} = \left\lceil \frac{\text{debt shares} \cdot I_b}{10^9} \right\rceil, \qquad
\text{supply} = \left\lfloor \frac{\text{supply shares} \cdot I_s}{10^9} \right\rfloor $$

## 5. Banded accrual: suppliers are never over-credited

Because the pool only publishes the band, accrual uses its edges:

$$ \rho_b = \rho\big(r(h)\big) \quad\text{(borrowers: upper edge, rounded up)} $$

$$ \rho_s = \left\lfloor \rho\big(r(l)\big) \cdot l \cdot (1 - f) \right\rfloor \quad\text{(suppliers: lower edge, rounded down)} $$

Real utilization $x$ lies in $[l, h]$ and $r$ never falls as $x$ rises, so

$$ \underbrace{r(l)\,l\,(1-f)}_{\text{paid to suppliers}} \;\le\; \underbrace{r(x)\,x\,(1-f)}_{\text{supplier share at the real utilization}} \;\le\; \underbrace{r(x)\,x}_{\text{paid by borrowers}} $$

Suppliers are credited no more than borrowers actually pay. The surplus stays in
the pool as reserves. A property test checks this for every band.

**Example.** Pool of $10,000, borrowers owe $5,000 ($u = 50\%$, $r = 2.5\%$):

| | Per year |
| :-- | --: |
| Borrowers pay | $125.00 |
| Suppliers receive $(1-f)$ of it | $112.50 (1.125% on $10,000) |
| Protocol reserves $f$ of it | $12.50 |

At $u = 90\%$ the same pool earns borrowers' interest of $0.9 \times 41.5\% = 37.35\%$
of the pool, of which suppliers receive $33.6\%$.

## 6. Private amounts: verify, never divide

Division inside multi-party computation is very expensive (an earlier design
needed about 20 billion compute units and was rejected). Cendra avoids it.
The client knows the public indexes, computes the share count itself, encrypts
$(\text{amount}, \text{shares})$ to the MXE, and the circuit only **checks** the
conversion with multiplications and comparisons:

| Operation | Circuit check |
| :-- | :-- |
| Supply | $\text{shares} \cdot I_s \le \text{amount} \cdot 10^9 < (\text{shares}+1)\, I_s$ |
| Withdraw supply, borrow | $\text{shares} \cdot I \ge \text{amount} \cdot 10^9 > (\text{shares}-1)\, I$ |
| Repay | $\text{shares} \cdot I_b \le \text{amount} \cdot 10^9 < (\text{shares}+1)\, I_b$ |

A wrong share count is simply refused. Measured cost of the verifying circuits is
about 0.6 to 1.0 billion compute units, roughly 20 times below the rejected design.

## 7. Health and liquidation

With collateral $C_{\text{sol}}$ lamports, SOL price $p$ and debt $D$ in USDC:

$$ V = \frac{C_{\text{sol}}}{10^9}\, p, \qquad
\text{borrow limit} = \text{LTV}\cdot V, \qquad
H = \frac{\text{LT}\cdot V}{D} $$

A position is liquidatable when $H < 1$. A liquidator repays up to $c \cdot D$ and
receives collateral worth the repaid amount plus the bonus $b$:

$$ \text{seize} = \left\lfloor \frac{\text{repay} \cdot 10^9\,(1 + b)}{p} \right\rfloor \text{ lamports} $$

The circuit verifies the rounding without dividing:
$\ \text{seize}\cdot p \cdot 10^4 \le \text{repay}\cdot 10^9\,(10^4 + \text{bonus bps}) < (\text{seize}+1)\, p \cdot 10^4$.

**Example.** A borrower deposits 1 SOL when $p = \$73.71$ and borrows \$36 (the
limit is $0.5 \times 73.71 = \$36.86$). Later SOL falls to $p = \$50$:

| | Value |
| :-- | --: |
| Collateral value $V$ | $50.00 |
| Liquidation threshold (65% of $V$) | $32.50 |
| Debt | $36.00, above the threshold, so liquidatable |
| Liquidator repays at most (50% of debt) | $18.00 |
| Collateral seized (5% bonus) | $18.90 = 0.378 SOL |

The oracle price used for collateral is the Pyth price minus its confidence
interval, so uncertainty always lowers the value of collateral.

## 8. Protocol revenue

$$ \text{annual protocol revenue} = f \cdot \sum_{\text{borrowers}} \text{interest paid} \approx f \cdot \bar r \cdot D $$

| Average debt $D$ | Average borrow rate $\bar r$ | Reserve factor $f$ | Revenue per year |
| --: | --: | --: | --: |
| $1,000,000 | 5% | 10% | $5,000 |
| $10,000,000 | 5% | 10% | $50,000 |
| $10,000,000 | 10% | 10% | $100,000 |

Revenue scales with borrowed volume and utilization, and the factor itself is a
governed parameter.

## 9. Where to check the numbers

| Topic | Rust | TypeScript model | Vectors |
| :-- | :-- | :-- | :-- |
| Rates, bands, indexes | `math/rate.rs`, `state/lending_pool.rs` | `reference-model/src/rate.ts` | `vectors/rate.vectors` |
| Fixed point | `math/fixed.rs` | `reference-model/src/fixed.ts` | `vectors/fixed.vectors` |
| Shares | `math/supply.rs` | `reference-model/src/supply.ts` | `vectors/supply.vectors` |
| Private conversions | `state/private_op.rs` | `sdk/src/private-op.ts` | `docs/adr/0004-private-amounts.md` |
$$

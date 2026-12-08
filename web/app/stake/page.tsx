import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StakeRoot } from "../../components/stake-root.tsx";
import { STAKING_ENABLED } from "../../lib/staking.ts";

export const metadata: Metadata = {
  title: "Stake | Cendra",
  description:
    "Lock CENDRA for 7, 30, 90, 180 or 360 days and share in the revenue of the Cendra lending market.",
};

export default function Page() {
  if (!STAKING_ENABLED) notFound();
  return <StakeRoot />;
}

import type { Metadata } from "next";
import { StakePage } from "../../components/stake-page.tsx";

export const metadata: Metadata = {
  title: "Stake | Walnut",
  description:
    "Stake WALNUT to participate in protocol governance and earn protocol rewards.",
};

export default function Page() {
  return <StakePage />;
}

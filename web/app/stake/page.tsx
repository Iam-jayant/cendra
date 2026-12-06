import type { Metadata } from "next";
import { StakePage } from "../../components/stake-page.tsx";

export const metadata: Metadata = {
  title: "Stake | Cendra",
  description:
    "Stake CENDRA to participate in protocol governance and earn protocol rewards.",
};

export default function Page() {
  return <StakePage />;
}

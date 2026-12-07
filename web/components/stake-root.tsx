"use client";

import dynamic from "next/dynamic";

// The wallet code only runs in the browser.
const StakePage = dynamic(
  () => import("./stake-page.tsx").then((m) => m.StakePage),
  {
    ssr: false,
    loading: () => <div className="min-h-dvh bg-page" />,
  },
);

export function StakeRoot() {
  return <StakePage />;
}

"use client";

import React, { useMemo } from "react";
import { avatarDataUri } from "../lib/avatar.ts";

export { avatarDataUri };

/**
 * Profile picture for a connected wallet: a collectible-style character
 * generated locally from the address (see lib/avatar.ts).
 */
export function WalletAvatar({
  address,
  size = 32,
  className = "",
}: {
  address: string;
  size?: number;
  className?: string;
}) {
  const src = useMemo(() => avatarDataUri(address), [address]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="Wallet avatar"
      width={size}
      height={size}
      draggable={false}
      className={`shrink-0 rounded-full object-cover ring-1 ring-black/10 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

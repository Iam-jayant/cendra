"use client";

import { useState } from "react";
import "../lib/polyfill.ts";
import "@solana/wallet-adapter-react-ui/styles.css";
import { WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import {
  WalletModalProvider,
  useWalletModal,
} from "@solana/wallet-adapter-react-ui";
import { AppSidebar, type AppTab } from "./app-sidebar.tsx";
import { AppHeaderBar } from "./app-header-bar.tsx";
import { AppWelcome } from "./app-welcome.tsx";
import { Dashboard } from "./dashboard.tsx";
import { CendraProvider } from "./cendra-provider.tsx";

function AppMain() {
  const [activeTab, setActiveTab] = useState<AppTab>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { connected, connecting } = useWallet();
  const { setVisible } = useWalletModal();

  return (
    <div className="min-h-dvh bg-page font-app-sans text-ink antialiased">
      {sidebarOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px] animate-in fade-in lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <AppSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
      />

      <div
        className={`flex min-h-dvh flex-col transition-[padding] duration-300 ${
          isCollapsed ? "lg:pl-24" : "lg:pl-[16.5rem]"
        }`}
      >
        <AppHeaderBar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
        <main className="flex flex-1 flex-col px-4 pb-6 pt-1 sm:px-6 lg:pr-6">
          {connected ? (
            <Dashboard activeTab={activeTab} onSelectTab={setActiveTab} />
          ) : (
            <AppWelcome
              onConnect={() => setVisible(true)}
              connecting={connecting}
            />
          )}
        </main>
      </div>
    </div>
  );
}

import { ToastProvider } from "./toast.tsx";

export default function App() {
  // Wallet Standard wallets (Phantom, Solflare, Backpack, ...) are detected
  // automatically, so no adapter list is needed.
  return (
    <WalletProvider wallets={[]} autoConnect>
      <WalletModalProvider>
        <ToastProvider>
          <CendraProvider>
            <AppMain />
          </CendraProvider>
        </ToastProvider>
      </WalletModalProvider>
    </WalletProvider>
  );
}

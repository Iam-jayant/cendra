import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";

/*
 * Telegraf is loaded locally so no font request leaves the origin
 * while a Viewing Key is unlocked (Requirement 14, strict CSP). The three
 * weights map to the design scale: 200 UltraLight, 400 Regular, 800 UltraBold.
 */
const telegraf = localFont({
  src: [
    {
      path: "./fonts/Telegraf-UltraLight.otf",
      weight: "100",
      style: "normal",
    },
    {
      path: "./fonts/Telegraf-UltraLight.otf",
      weight: "200",
      style: "normal",
    },
    {
      path: "./fonts/Telegraf-UltraLight.otf",
      weight: "300",
      style: "normal",
    },
    { path: "./fonts/Telegraf-Regular.otf", weight: "400", style: "normal" },
    { path: "./fonts/Telegraf-UltraBold.otf", weight: "800", style: "normal" },
  ],
  variable: "--font-telegraf",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

/*
 * Inter drives the app screens. It is a variable font, so every weight from 400
 * to 700 is real (Telegraf has no semibold). Served from this origin like
 * Telegraf, so no font request leaves the site while a Viewing Key is unlocked.
 */
const inter = localFont({
  src: "./fonts/Inter-Variable.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Cendra - Private lending on Solana",
  description:
    "Cendra is private lending on Solana powered by Arcium MPC. Balances, collateral and debt are encrypted, and only you can decrypt them with your Viewing Key.",
  openGraph: {
    title: "Cendra - Private lending on Solana",
    description: "Private lending on Solana, powered by Arcium MPC.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cendra - Private lending on Solana",
    description: "Private lending on Solana, powered by Arcium MPC.",
    images: ["/og-image.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${telegraf.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body
        className="bg-[#F5F3EF] font-sans text-cendra-black antialiased"
        suppressHydrationWarning
      >
        {children}
        {/* Vercel Web Analytics. It reports nothing until Analytics is enabled
            for the project in the Vercel dashboard. The script is served from
            this site, so no third party sees visitors. */}
        <Script id="vercel-analytics" strategy="afterInteractive">
          {
            "window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };"
          }
        </Script>
        <Script src="/_vercel/insights/script.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Kalam, Martian_Mono } from "next/font/google";
import "./globals.css";
import { AppStateProvider } from "@/components/AppState";
import { Shell } from "@/components/Shell";

const body = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const mono = Martian_Mono({ variable: "--font-num", subsets: ["latin", "latin-ext"], axes: ["wdth"] });
/** handwriting, only for the Community post-it notes */
const hand = Kalam({ variable: "--font-kalam", subsets: ["latin", "latin-ext"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Expat planner: would you get richer abroad?",
  description: "From real 2026 tax, salary and rent data: how much money you would have after 5 years abroad compared with staying at home.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#07090d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${mono.variable} ${hand.variable} antialiased`}>
      <body className="font-sans">
        <AppStateProvider>
          <Shell>{children}</Shell>
        </AppStateProvider>
      </body>
    </html>
  );
}

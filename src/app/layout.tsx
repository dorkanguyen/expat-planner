import type { Metadata, Viewport } from "next";
import { Fraunces, Hanken_Grotesk, Martian_Mono } from "next/font/google";
import "./globals.css";
import { AppStateProvider } from "@/components/AppState";
import { Shell } from "@/components/Shell";

const display = Fraunces({ variable: "--font-display-face", subsets: ["latin", "latin-ext"], axes: ["SOFT", "WONK", "opsz"], style: ["normal", "italic"] });
const body = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const mono = Martian_Mono({ variable: "--font-num", subsets: ["latin", "latin-ext"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "Expat planner: would you get richer abroad?",
  description: "From real 2026 tax, salary and rent data: how much money you would have after 5 years abroad compared with staying at home.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#07090d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} antialiased`}>
      <body className="font-sans">
        <AppStateProvider>
          <Shell>{children}</Shell>
        </AppStateProvider>
      </body>
    </html>
  );
}

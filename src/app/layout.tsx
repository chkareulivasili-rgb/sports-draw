import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import Header from "@/components/Header";
import VerifyBanner from "@/components/VerifyBanner";
import { Toaster } from "@/components/forms";
import { isDemoMode } from "@/lib/db";
import "./globals.css";

const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });
const display = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Sports Draw – Team & Academy Planner",
  description: "Practices, weekly, monthly and yearly plans, drill drawings and tournament draws for kids and adult teams.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <Header />
        <VerifyBanner />
        <main>{children}</main>
        {isDemoMode() && (
          <div className="demo-badge no-print" title="Temporary in-memory database with sample data. Changes are lost when the server restarts.">
            Demo data
          </div>
        )}
        <Toaster />
      </body>
    </html>
  );
}

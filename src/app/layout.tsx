import type { Metadata } from "next";
import Header from "@/components/Header";
import { isDemoMode } from "@/lib/db";
import "./globals.css";
import "./app.css";

export const metadata: Metadata = {
  title: "Sports Draw – Team & Academy Planner",
  description: "Practices, weekly, monthly and yearly plans, drill drawings and tournament draws for kids and adult teams.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {isDemoMode() && (
          <div className="demo-banner no-print">
            Demo mode: temporary in-memory database with sample data. Changes are lost when the server restarts.
          </div>
        )}
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}

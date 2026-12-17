import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/store/useAppStore";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "SiliconLab — Zero to VLSI Engineer",
  description:
    "Interactive semiconductor engineering platform combining VLSI calculators, digital/CMOS/STA/SDC laboratories, RTL coding playground, VCD waveform viewer, and structured learning academy.",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased selection:bg-[#22C55E]/30 selection:text-[#F8FAFC]">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}

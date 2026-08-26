import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Sora, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import BottomNavigation from "@/components/layout/BottomNavigation";
import Footer from "@/components/layout/Footer";
import { getCurrentGameweekCached } from "@/lib/server-api";
import type { Gameweek } from "@/lib/types";
import { GameweekProvider } from "@/context/GameweekContext";

const sora = Sora({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const jbMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-jbmono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sharks Pro Max — FPL Competition",
  description:
    "The digital home of the Sharks Pro Max Fantasy Premier League competition. See who's in, follow the gameweek, and enter in seconds.",
};

export const viewport: Viewport = {
  themeColor: "#0C0918",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let currentGameweek: Gameweek | null = null;

  try {
    currentGameweek = await getCurrentGameweekCached();
  } catch {
    currentGameweek = null;
  }

  return (
    <html
      lang="en"
      className={`${sora.variable} ${inter.variable} ${jbMono.variable}`}
    >
      <body>
        <GameweekProvider currentGameweek={currentGameweek}>
          <Header currentGameweek={currentGameweek} />

          <main className="pb-16 md:pb-0">{children}</main>

          <Footer />
          <BottomNavigation />
        </GameweekProvider>
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID ?? ""} />
      </body>
    </html>
  );
}

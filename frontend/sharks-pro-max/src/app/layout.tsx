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
  metadataBase: new URL("https://sharkspromax.vercel.app"),

  title: {
    default: "Sharks Pro Max — FPL Competition",
    template: "%s | Sharks Pro Max",
  },

  description:
    "Sharks Pro Max is a Fantasy Premier League community. Follow the leaderboard, fixtures and every gameweek.",

  keywords: [
    "Sharks Pro Max",
    "FPL",
    "Fantasy Premier League",
    "FPL competition",
    "Fantasy Football Ghana",
    "FPL Ghana",
    "Ghana FPL",
  ],

  robots: {
    index: true,
    follow: true,
  },

  openGraph: {
    title: "Sharks Pro Max — FPL Competition",
    description:
      "Follow the Sharks Pro Max leaderboard, fixtures and every FPL gameweek.",
    url: "https://sharkspromax.vercel.app",
    siteName: "Sharks Pro Max",
    type: "website",
    locale: "en_GH",
    images: [
      {
        url: "/opengraph-image.jpg",
        width: 1200,
        height: 630,
        alt: "Sharks Pro Max — FPL Competition",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "Sharks Pro Max — FPL Competition",
    description:
      "Follow the Sharks Pro Max leaderboard, fixtures and every FPL gameweek.",
    images: ["/opengraph-image.jpg"],
  },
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
    // Not fatal. The home page asks again from the browser.
    currentGameweek = null;
  }

  return (
    <html
      lang="en"
      className={`${sora.variable} ${inter.variable} ${jbMono.variable}`}
    >
      <body>
        <GameweekProvider serverGameweek={currentGameweek}>
          <Header />

          <main className="pb-16 md:pb-0">{children}</main>

          <Footer />
          <BottomNavigation />
        </GameweekProvider>

        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID ?? ""} />
      </body>
    </html>
  );
}

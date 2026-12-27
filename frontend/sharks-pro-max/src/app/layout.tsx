import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Archivo } from "next/font/google";
import "./globals.css";
import Footer from "@/components/layout/Footer";
import PhoneHelper from "@/components/phone/PhoneHelper";
import SiteMenu from "@/components/layout/SiteMenu";
import { getCurrentGameweekCached } from "@/lib/server-api";
import type { Gameweek } from "@/lib/types";
import { GameweekProvider } from "@/context/GameweekContext";

// A sporty font with an open licence (SIL OFL), so we may use it freely.
// "wdth" lets the headlines be a little wider than the text.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://sharkspromax.vercel.app"),

  title: {
    default: "Sharks Pro Max: FPL with friends",
    template: "%s | Sharks Pro Max",
  },

  description:
    "Sharks Pro Max is a Fantasy Premier League community. Follow the leaderboard, fixtures and every gameweek.",

  // The name of the installed app, as in manifest.ts.
  applicationName: "Sharks FPL",

  // On the iPhone Home Screen: the name, and no browser bars. The icons come
  // from icon.svg, favicon.ico and apple-icon.png in this folder.
  appleWebApp: { capable: true, title: "Sharks FPL", statusBarStyle: "default" },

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
    title: "Sharks Pro Max: FPL with friends",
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
        alt: "Sharks Pro Max: FPL with friends",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "Sharks Pro Max: FPL with friends",
    description:
      "Follow the Sharks Pro Max leaderboard, fixtures and every FPL gameweek.",
    images: ["/opengraph-image.jpg"],
  },
};

// Android offers to install the site very early, before React is there. We keep
// that question for our own button, so the phone never asks by itself.
const KEEP_INSTALL_QUESTION =
  'addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.sharksInstall=e})';

export const viewport: Viewport = {
  themeColor: "#2a0c66",
  width: "device-width",
  initialScale: 1,
  // The menu keeps itself clear of the line at the bottom of an iPhone.
  viewportFit: "cover",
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
    <html lang="en" className={archivo.variable}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: KEEP_INSTALL_QUESTION }} />
        <GameweekProvider serverGameweek={currentGameweek}>
          <SiteMenu />
          {children}
          <Footer />
          <PhoneHelper />
        </GameweekProvider>

        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID ?? ""} />
      </body>
    </html>
  );
}

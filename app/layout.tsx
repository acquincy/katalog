import type { Metadata, Viewport } from "next";
import { Geist_Mono, Space_Grotesk, Unbounded } from "next/font/google";
import { ServiceWorker } from "@/components/pwa/service-worker";
import { Notices } from "@/components/notice";
import { LOGO_PREVIEW } from "@/lib/logo";
import { SCREEN_FIT } from "@/lib/screen-fit";
import "./globals.css";

// Sticker: Unbounded for titles and the Katalog name, Space Grotesk for text
// (both carry ₦). GATE: IDEA-WP-22-5
const display = Unbounded({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
});

const text = Space_Grotesk({
  variable: "--font-text",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Katalog", template: "%s · Katalog" },
  description: "Add your products, set your prices and share one link everywhere you sell.",
  applicationName: "Katalog",
  manifest: "/app.webmanifest",
  // Set here, not as icon files, so each shop's layout can swap in its own icon.
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/pwa/icon?size=180", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "Katalog", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  // absolute preview links need a fixed address; shop pages build theirs per request
  metadataBase: process.env.KATALOG_PUBLIC_URL ? new URL(process.env.KATALOG_PUBLIC_URL) : undefined,
  openGraph: { siteName: "Katalog", images: [LOGO_PREVIEW] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f3f0ff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning // SCREEN_FIT writes the screen's measures on it first
      className={`${display.variable} ${text.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: SCREEN_FIT }} />
        {children}
        <Notices />
        <ServiceWorker />
      </body>
    </html>
  );
}

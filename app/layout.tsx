import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist_Mono, Inter } from "next/font/google";
import { ServiceWorker } from "@/components/pwa/service-worker";
import { Notices } from "@/components/notice";
import "./globals.css";

// Fonts chosen with Google's guide: two superfamilies, both with the naira sign.
// Inter reads clearly at small sizes on any phone (tall x-height, tabular figures);
// Bricolage Grotesque gives titles and the Katalog name their character (optical
// sizes and widths). GATE: IDEA-WP-22-4
const sans = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
});

const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz", "wdth"],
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
  openGraph: { siteName: "Katalog", images: [{ url: "/preview.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f6f8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Notices />
        <ServiceWorker />
      </body>
    </html>
  );
}

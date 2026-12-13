import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const display = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://walidhasan.net"),
  title: {
    default: "Walid Ibne Hasan — Backend & Data Platform Engineer",
    template: "%s — Walid Ibne Hasan",
  },
  description:
    "Backend and Data Platform Engineer, founder and CEO of CodeNerve. Python, FastAPI, PostgreSQL, AWS, ETL, automation and production systems.",
  keywords: [
    "Walid Ibne Hasan",
    "Data Platform Engineer",
    "Backend Engineer",
    "Python Engineer",
    "FastAPI",
    "PostgreSQL",
    "CodeNerve",
    "Deltaflow",
  ],
  authors: [{ name: "Walid Ibne Hasan", url: "https://walidhasan.net" }],
  creator: "Walid Ibne Hasan",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "https://walidhasan.net",
    title: "Walid Ibne Hasan — Backend & Data Platform Engineer",
    description: "I build the layer between raw data and decisions.",
    siteName: "Walid Ibne Hasan",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Walid Ibne Hasan" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Walid Ibne Hasan — Backend & Data Platform Engineer",
    description: "I build the layer between raw data and decisions.",
    images: ["/og.jpg"],
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#050708",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

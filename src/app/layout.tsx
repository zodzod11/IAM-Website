import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { InteractionTracking } from "@/components/analytics/InteractionTracking";
import { VercelObservability } from "@/components/analytics/VercelObservability";
import "./globals.css";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://iam-website-ten.vercel.app";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Impact - Audio & Media | Event Production & AV Integration",
    template: "%s | Impact - Audio & Media",
  },
  description:
    "Live event production, AV system design, and church technical training for organizations across New England. Audio, video, lighting, and media — done with impact.",
  icons: {
    icon: "/favicon.svg",
    apple: "/favicon.svg",
  },
  openGraph: {
    title: "Impact - Audio & Media",
    description:
      "Event production, AV systems integration, and ministry technology support for organizations across New England.",
    siteName: "Impact - Audio & Media",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "/images/og/iam-og.jpg",
        width: 1200,
        height: 630,
        alt: "IAM event production — lighting and audio setup at an evening celebration",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Impact - Audio & Media",
    description:
      "Event production, AV systems integration, and ministry technology support across New England.",
    images: ["/images/og/iam-og.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Impact - Audio & Media",
    alternateName: "IAM",
    url: SITE_URL,
    description:
      "Live event production, AV system design, and church technical training for organizations across New England.",
    areaServed: [
      { "@type": "City", name: "Boston" },
      { "@type": "State", name: "Massachusetts" },
      { "@type": "State", name: "New England" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      email: "hello@impactaudiomedia.com",
      contactType: "sales",
      availableLanguage: "English",
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Services",
      itemListElement: [
        {
          "@type": "Service",
          name: "Event Production",
          description: "Live sound, video, lighting, and media production for events.",
        },
        {
          "@type": "Service",
          name: "AV Systems Integration",
          description: "Professional AV consultation, design, and installation.",
        },
        {
          "@type": "Service",
          name: "Church AV & Ministry Support",
          description: "Training, staffing, and systems for church AV ministries.",
        },
      ],
    },
  };

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* ── JSON-LD Structured Data ──────────────── */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
        {/* Measurement: GA4 is the only page-view source; Vercel is
            traffic + performance only. Mounted once, here. */}
        <GoogleAnalytics />
        <InteractionTracking />
        <VercelObservability />
      </body>
    </html>
  );
}

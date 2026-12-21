import type { Metadata, Viewport } from "next";
import "./globals.css";
import InstallPrompt from "@/components/InstallPrompt";

const siteUrl = "https://www.wedvira.com";
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": siteUrl + "/#organization",
      name: "WEDVIRA",
      url: siteUrl,
      description: "Wedding planning, vendor discovery, budgeting and booking platform.",
      logo: siteUrl + "/icons/wedvira-512.svg",
    },
    {
      "@type": "WebSite",
      "@id": siteUrl + "/#website",
      name: "WEDVIRA",
      url: siteUrl,
      publisher: { "@id": siteUrl + "/#organization" },
      inLanguage: ["en-IN", "hi-IN"],
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "WEDVIRA | Global Wedding Planning, Budget & Booking",
    template: "%s | WEDVIRA",
  },
  description:
    "Plan your wedding with WEDVIRA. Explore wedding ideas, build a realistic budget, organise every detail and discover wedding professionals in one place.",
  applicationName: "WEDVIRA",
  alternates: { canonical: "/" },
  icons: {
    icon: [{ url: "/icons/wedvira-192.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/wedvira-192.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "WEDVIRA",
    title: "WEDVIRA | Your Wedding, Thoughtfully Planned",
    description:
      "From wedding budget planning to vendor discovery, bring every detail of your celebration together with WEDVIRA.",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "WEDVIRA | Global Wedding Planning",
    description:
      "Plan your wedding budget, discover ideas and organise your celebration with WEDVIRA.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "WEDVIRA" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#101b31",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <InstallPrompt />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}

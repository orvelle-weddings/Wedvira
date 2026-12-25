import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "WEDVIRA Plans & Pricing",
  description:
    "Start with a 3-day WEDVIRA free trial. Compare Basic, Plus and Premium wedding planning plans, then choose the tools that fit your celebration.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "WEDVIRA Plans & Pricing",
    description:
      "Explore WEDVIRA wedding planning plans, start with a 3-day free trial and find the right experience for your celebration.",
    url: "https://www.wedvira.com/pricing",
    siteName: "WEDVIRA",
    type: "website",
    locale: "en_IN",
  },
};

export default function PricingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}

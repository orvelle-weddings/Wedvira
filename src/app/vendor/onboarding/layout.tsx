import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vendor Onboarding",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function VendorOnboardingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

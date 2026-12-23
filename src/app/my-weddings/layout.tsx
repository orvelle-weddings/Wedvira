import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Weddings",
  alternates: { canonical: null },
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function MyWeddingsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

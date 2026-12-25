import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Discover Wedding Vendors",
  alternates: { canonical: "/vendors" },
  openGraph: { url: "https://www.wedvira.com/vendors" },
};

export default function VendorsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

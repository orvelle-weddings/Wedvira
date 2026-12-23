import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Control Center",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: undefined },
  openGraph: { url: undefined },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

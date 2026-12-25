import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Get Wedding Vendor Matches",
  alternates: { canonical: "/enquire" },
  openGraph: { url: "https://www.wedvira.com/enquire" },
};

export default function EnquiryLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

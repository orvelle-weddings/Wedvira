import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Join WEDVIRA as a Wedding Vendor",
  alternates: { canonical: "/vendor/join" },
  openGraph: { url: "https://www.wedvira.com/vendor/join" },
};

export default function VendorJoinLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

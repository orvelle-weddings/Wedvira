import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
  alternates: { canonical: undefined },
  openGraph: { url: undefined },
};

export default function LoginLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

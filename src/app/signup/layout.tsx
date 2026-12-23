import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an Account",
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
  alternates: { canonical: undefined },
  openGraph: { url: undefined },
};

export default function SignupLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

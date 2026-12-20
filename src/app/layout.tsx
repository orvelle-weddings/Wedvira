import type { Metadata, Viewport } from "next";
import "./globals.css";
import InstallPrompt from "@/components/InstallPrompt";

export const metadata: Metadata = {
  title: "WEDVIRA — Plan your wedding beautifully",
  description: "Discover trusted wedding vendors, venues and services. Plan every detail in one place with WEDVIRA.",
  applicationName: "WEDVIRA",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "WEDVIRA" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#101b31" };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}<InstallPrompt /></body></html>;
}

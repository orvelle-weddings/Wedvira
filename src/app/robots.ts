import type { MetadataRoute } from "next";

const siteUrl = "https://www.wedvira.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/vendors", "/enquire", "/vendor/join", "/pricing"],
        disallow: ["/api/", "/login", "/my-weddings", "/admin", "/ai-commander", "/vendor/onboarding", "/vendor/inbox", "/vendor/bookings", "/vendor/portfolio"],
      },
      {
        userAgent: "GPTBot",
        disallow: ["/my-weddings", "/admin", "/api/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

import type { MetadataRoute } from "next";

const siteUrl = "https://www.wedvira.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/vendors", "/enquire", "/vendor/join"],
        disallow: ["/api/", "/login", "/my-weddings", "/admin", "/vendor/dashboard"],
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

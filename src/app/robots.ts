import type { MetadataRoute } from "next";

const siteUrl = "https://www.wedvira.com";

const publicRoutes = ["/", "/vendors", "/enquire", "/vendor/join", "/pricing"];
const privateRoutes = [
  "/api/",
  "/login",
  "/my-weddings",
  "/admin",
  "/ai-commander",
  "/vendor/onboarding",
  "/vendor/inbox",
  "/vendor/bookings",
  "/vendor/portfolio",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: publicRoutes,
        disallow: privateRoutes,
      },
      // Keep the explicit GPTBot group aligned with the general crawler policy.
      // robots.txt is crawl guidance, not an access-control mechanism.
      {
        userAgent: "GPTBot",
        allow: publicRoutes,
        disallow: privateRoutes,
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

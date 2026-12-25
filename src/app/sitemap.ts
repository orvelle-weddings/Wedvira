import type { MetadataRoute } from "next";

const siteUrl = "https://www.wedvira.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    "",
    "/vendors",
    "/enquire",
    "/vendor/join",
    "/pricing",
    "/privacy",
    "/terms",
  ];

  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/vendors" ? 0.9 : route === "/pricing" ? 0.8 : 0.6,
  }));
}

import type { MetadataRoute } from "next";

const siteUrl = "https://www.wedvira.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    "",
    "/vendors",
    "/enquire",
    "/vendor/join",
    "/privacy",
    "/terms",
  ];

  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/vendors" ? 0.9 : 0.6,
  }));
}

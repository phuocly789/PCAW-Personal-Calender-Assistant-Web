import type { MetadataRoute } from "next";

const siteUrl = "https://pcaw.lmp.id.vn";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/calendar", "/sheets", "/stats", "/auth/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}

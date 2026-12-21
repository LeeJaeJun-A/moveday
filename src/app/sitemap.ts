import type { MetadataRoute } from "next";
import { ESSENTIAL_CATEGORIES } from "@/lib/categories";
import { getActiveRegions } from "@/lib/genrank";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://moveday-five.vercel.app";
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
  ];

  try {
    const { regions } = await getActiveRegions();
    const coreKeys = ESSENTIAL_CATEGORIES.filter((c) => c.defaultIncluded).map(
      (c) => c.key
    );

    for (const region of regions) {
      entries.push({
        url: `${siteUrl}/r/${region.slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.9,
      });

      for (const catKey of coreKeys) {
        if (region.publishedKeys.includes(catKey)) {
          entries.push({
            url: `${siteUrl}/r/${region.slug}/${catKey}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 0.75,
          });
          entries.push({
            url: `${siteUrl}/q/${catKey}--${region.slug}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }
      }
    }
  } catch {
    // Fallback minimal sitemap if build runs without API key
  }

  return entries;
}

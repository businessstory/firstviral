import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, absUrl } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    ...PUBLIC_PAGES.map((p) => ({ url: absUrl(p.path), changeFrequency: "weekly" as const, priority: p.priority })),
  ];
}

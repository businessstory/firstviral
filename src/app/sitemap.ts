import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, absUrl } from "@/lib/site";
import { getNewsletterPosts } from "@/lib/supabase";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getNewsletterPosts().catch(() => []);
  return [
    ...PUBLIC_PAGES.map((p) => ({ url: absUrl(p.path), changeFrequency: "weekly" as const, priority: p.priority })),
    ...posts.map((p) => ({ url: absUrl(`/48/${p.id}`), lastModified: new Date(p.published_at), changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}

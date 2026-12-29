import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// 검색엔진과 AI 검색(ChatGPT, Claude, Perplexity, Gemini 등)이 공개 페이지를 읽도록 허용한다.
const PRIVATE = ["/admin-952988", "/api/", "/auth/", "/login", "/signup"];
const AI_BOTS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot-Extended", "Bingbot", "Yeti", "Daumoa",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_BOTS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}

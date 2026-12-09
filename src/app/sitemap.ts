import type { MetadataRoute } from "next";
import { db } from "@/lib/db/store";
import { isPublic } from "@/lib/domain/view";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const d = db();
  const statics = ["", "/explore", "/now", "/articles", "/debates", "/investigations", "/counterpoints", "/trending", "/c", "/archive", "/unanswered", "/manifesto", "/about", "/rules", "/transparency", "/credibility", "/algorithm", "/privacy"];
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: "daily" as const })),
    ...d.communities.filter((c) => c.status === "active").map((c) => ({ url: `${base}/c/${c.slug}`, changeFrequency: "daily" as const })),
    // El contenido de demostración no se indexa.
    ...d.posts.filter((p) => isPublic(p) && !p.isDemo).map((p) => ({ url: `${base}/p/${p.slug}`, lastModified: p.updatedAt })),
  ];
}

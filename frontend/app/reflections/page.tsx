import Link from "next/link";

import { Icon } from "../components/ui-icon";
import { ReflectionsFeed } from "../components/reflections-feed";
import type { Reflection } from "../components/reflections-feed";
import { HelpTip } from "../components/help-tip";
import type { Metadata } from "next";

const reflectionsTitle = "Reflections | Mindsupport";
const reflectionsDescription = "Gentle reflections shared anonymously with Mindsupport, and reviewed with care before publication.";

export const metadata: Metadata = {
  title: reflectionsTitle,
  description: reflectionsDescription,
  alternates: { canonical: "/reflections" },
  openGraph: {
    type: "website",
    url: "/reflections",
    siteName: "Mindsupport Psychotherapy",
    title: reflectionsTitle,
    description: reflectionsDescription,
    images: [{ url: "/reflections/opengraph-image.png", width: 1200, height: 630, alt: "Mindsupport Reflections — Words shared with care" }],
  },
  twitter: {
    card: "summary_large_image",
    title: reflectionsTitle,
    description: reflectionsDescription,
    images: ["/reflections/opengraph-image.png"],
  },
};

async function getInitialReflections(): Promise<Reflection[] | null> {
  const apiOrigin = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  if (!apiOrigin) return null;
  try {
    const response = await fetch(`${apiOrigin}/api/public/reflections`, { next: { revalidate: 300 } });
    if (!response.ok) return null;
    const payload = await response.json() as { reflections?: Array<Record<string, unknown>> };
    if (!Array.isArray(payload.reflections)) return [];
    return payload.reflections.filter((item) => typeof item.id === "string" && typeof item.text === "string").map((item) => ({
      id: String(item.id),
      text: String(item.text),
      createdAt: String(item.createdAt || ""),
      likes: Number(item.likes) || 0,
      liked: false,
      category: "SHARED WITH CARE",
      footer: "Reviewed by Mindsupport",
    }));
  } catch {
    return null;
  }
}

export default async function ReflectionsPage() {
  const initialReflections = await getInitialReflections();
  return <main className="subpage reflections-page"><section className="reflections-content"><div className="section-label help-label">WORDS THAT MAKE ROOM <HelpTip label="Reflections">A place to read thoughts and experiences shared by others. Messages are reviewed before publication; you can like or download a reflection to keep or share it.</HelpTip></div><h1>Small reflections.<br/><em>Shared with care.</em></h1><p className="reflections-lede">Sometimes another person’s words help us find our own. Messages appear here only after a team review. These personal experiences are shared for reflection, not as clinical advice.</p><ReflectionsFeed initialReflections={initialReflections}/><Link className="button button-primary" href="/say">Share a thought anonymously <Icon name="arrow"/></Link><p className="reflections-lede"><Link href="/therapy-questions">Questions about starting therapy? Read practical answers.</Link></p></section></main>;
}

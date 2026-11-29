import Link from "next/link";

import { Icon } from "../components/ui-icon";
import { ReflectionsFeed } from "../components/reflections-feed";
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

export default function ReflectionsPage() {
  return <main className="subpage reflections-page"><section className="reflections-content"><div className="section-label help-label">WORDS THAT MAKE ROOM <HelpTip label="Reflections">A place to read thoughts and experiences shared by others. Messages are reviewed before publication; you can like or download a reflection to keep or share it.</HelpTip></div><h1>Small reflections.<br/><em>Shared with care.</em></h1><p className="reflections-lede">Sometimes another person’s words help us find our own. Messages appear here only after a team review.</p><ReflectionsFeed/><Link className="button button-primary" href="/say">Share a thought anonymously <Icon name="arrow"/></Link></section></main>;
}

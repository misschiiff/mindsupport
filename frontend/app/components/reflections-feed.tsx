"use client";

import { useEffect, useState } from "react";
import { Icon } from "./ui-icon";
import { SubscriberSignup } from "./subscriber-signup";
import { downloadReflectionImage } from "./reflection-share-card";
import { getPublicApi, mutatePublicApi } from "../lib/api-client";

export type Reflection = { id: string; text: string; createdAt?: string; likes: number; liked?: boolean; category: string; footer: string };

function ReflectionActions({ item }: { item: Reflection }) {
  const [engagement, setEngagement] = useState({ likes: item.likes, liked: Boolean(item.liked) });
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    setEngagement({ likes: item.likes, liked: Boolean(item.liked) });
  }, [item.likes, item.liked]);

  async function toggleLike() {
    if (pending) return;
    setPending(true);
    try {
      const result = await mutatePublicApi(`reflections/${encodeURIComponent(item.id)}/like`, { liked: !engagement.liked });
      setEngagement({ likes: Number(result.likes) || 0, liked: Boolean(result.liked) });
      setNotice("Your like has been saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Your like couldn’t be saved. Please try again.");
    } finally { setPending(false); }
  }

  async function download() {
    try {
      await downloadReflectionImage(item.text, item.id);
      setNotice("Reflection downloaded as an image.");
    } catch { setNotice("This browser couldn’t create the image. Please try again."); }
  }

  return <div className="reflection-actions"><button type="button" className={`reflection-action${engagement.liked ? " liked" : ""}`} aria-pressed={engagement.liked} aria-label={`${engagement.liked ? "Unlike" : "Like"} this reflection, ${engagement.likes} likes`} disabled={pending} onClick={() => void toggleLike()}><Icon name="heart" size={16}/><span>{engagement.likes}</span></button><button type="button" className="reflection-action" onClick={download}><Icon name="download" size={16}/><span>Download</span></button>{notice && <span role="status" className="sr-only">{notice}</span>}</div>;
}

export function ReflectionsFeed({ initialReflections }: { initialReflections?: Reflection[] | null }) {
  const hasInitialReflections = Array.isArray(initialReflections);
  const [published, setPublished] = useState<Reflection[]>(initialReflections ?? []);
  const [feedError, setFeedError] = useState("");
  const [loaded, setLoaded] = useState(hasInitialReflections);
  useEffect(() => {
    let active = true;
    getPublicApi("reflections").then((result) => {
      if (!active) return;
      const values = Array.isArray(result.reflections) ? result.reflections as Array<Record<string, unknown>> : [];
      setPublished(values.filter((item) => typeof item.id === "string" && typeof item.text === "string").map((item) => ({
        id: String(item.id), text: String(item.text), createdAt: String(item.createdAt || ""),
        likes: Number(item.likes) || 0, liked: Boolean(item.liked), category: "SHARED WITH CARE",
        footer: "Reviewed by Mindsupport",
      })));
      setLoaded(true);
    }).catch((error: unknown) => {
      if (active) {
        if (!hasInitialReflections) setFeedError(error instanceof Error ? error.message : "Shared reflections couldn’t be loaded.");
        setLoaded(true);
      }
    });
    return () => { active = false; };
  }, [hasInitialReflections]);

  const cards = published;

  return <><div className="demo-label"><Icon name="shield" size={16}/> Anonymous messages appear only after review and approval.</div>{feedError && <p className="reflection-feed-notice" role="status">{feedError}</p>}{!loaded && <p className="reflection-feed-notice" role="status">Loading reflections…</p>}{loaded && !feedError && cards.length === 0 && <div className="reflection-feed-notice"><strong>There’s room for your words here.</strong><br/>New reflections will appear after they’ve been reviewed and approved.</div>}<div className="reflection-grid">{cards.map((item, index) => <div className="reflection-grid-item" key={item.id}><article className={`reflection-card reflection-card-${index % 3}`}><span>{item.category}</span><p>“{item.text}”</p><small>{item.footer}</small><div className="reflection-card-foot"><span>Shared anonymously</span><ReflectionActions item={item}/></div></article>{(index + 1) % 6 === 0 && <SubscriberSignup/>}</div>)}</div>{cards.length > 0 && <small className="reflection-engagement-note">Likes on shared reflections are stored as anonymous per-reflection counts.</small>}</>;
}

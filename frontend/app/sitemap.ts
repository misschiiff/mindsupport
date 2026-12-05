import type { MetadataRoute } from "next";

const siteUrl = "https://www.mindsupporthq.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/start", "/book", "/sessions", "/therapy-questions", "/reflections"].map((path) => ({
    url: new URL(path, siteUrl).toString(),
    changeFrequency: path === "/reflections" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/therapy-questions" ? 0.8 : 0.7,
  }));
}

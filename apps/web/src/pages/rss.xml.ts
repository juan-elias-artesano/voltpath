import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { SITE } from "../data/site";
import { articleHref, getPublishedArticles } from "../lib/content";

export const GET: APIRoute = async (context) => {
  const site = context.site ?? new URL("http://localhost:4321");
  const articles = getPublishedArticles(await getCollection("articles")).filter(
    (entry) => !entry.data.seo?.noindex
  );

  return rss({
    title: "VoltPath guides",
    description: SITE.description,
    site,
    items: articles.map((entry) => ({
      title: entry.data.title,
      description: entry.data.description,
      pubDate: new Date(`${entry.data.publishedAt}T00:00:00.000Z`),
      link: articleHref(entry.id),
      categories: [entry.data.topic, ...entry.data.tags]
    })),
    customData: "<language>en-GB</language>"
  });
};

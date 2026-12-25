import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { articleFrontmatterSchema, pageFrontmatterSchema } from "@voltpath/content-model";

const articles = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/articles" }),
  schema: articleFrontmatterSchema
});

const pages = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/pages" }),
  schema: pageFrontmatterSchema
});

export const collections = { articles, pages };

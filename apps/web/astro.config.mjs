import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { unified } from "@astrojs/markdown-remark";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL ?? "http://localhost:4321",
  output: "static",
  trailingSlash: "always",
  build: {
    format: "directory"
  },
  integrations: [sitemap()],
  markdown: {
    processor: unified({
      rehypePlugins: [[rehypeSanitize, defaultSchema]]
    })
  }
});

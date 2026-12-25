import {
  contentFilePath,
  CONTENT_PATHS,
  isValidSlug,
  parseEntry,
  type EntryKind
} from "@voltpath/content-model";

import type {
  ContentStore,
  EntryFrontmatter,
  SiteFileKey,
  SiteFilesStore,
  StoredEntry
} from "../contracts";
import { AppError, UpstreamError } from "../lib/errors";
import { GitHubClient } from "./github-client";

export class GitHubContentStore implements ContentStore {
  constructor(private readonly client: GitHubClient) {}

  async list(kind: EntryKind): Promise<StoredEntry[]> {
    const directory = kind === "article" ? CONTENT_PATHS.articleDirectory : CONTENT_PATHS.pageDirectory;
    const items = await this.client.listDirectory(directory);
    const entries = await Promise.all(
      items
        .filter((item) => item.name.endsWith(".md"))
        .map(async (item) => {
          const file = await this.client.getFile(item.path);
          if (!file) return null;
          try {
            const parsed = parseEntry(kind, file.content);
            return {
              ...parsed,
              kind,
              id: item.name.replace(/\.md$/, "")
            } satisfies StoredEntry;
          } catch {
            throw new UpstreamError(`GitHub content file ${item.path} is not valid ${kind} content.`);
          }
        })
    );
    return entries.filter((entry): entry is StoredEntry => entry !== null);
  }

  async get(kind: EntryKind, id: string): Promise<StoredEntry | null> {
    if (!isValidSlug(id)) throw new AppError(422, "invalid_id", "That entry id is not a valid slug.");
    const file = await this.client.getFile(contentFilePath(kind, id));
    if (!file) return null;
    try {
      return { ...parseEntry(kind, file.content), kind, id };
    } catch {
      throw new UpstreamError("That file in GitHub is not valid VoltPath content.");
    }
  }

  async commit(kind: EntryKind, id: string, markdown: string, message: string): Promise<{ sha: string }> {
    if (!isValidSlug(id)) throw new AppError(422, "invalid_id", "That entry id is not a valid slug.");
    const path = contentFilePath(kind, id);
    const existing = await this.client.getFile(path);
    return this.client.putFile(path, markdown, message, existing?.sha);
  }
}

export class GitHubSiteFilesStore implements SiteFilesStore {
  constructor(private readonly client: GitHubClient) {}

  private pathFor(file: SiteFileKey): string {
    return file === "menus" ? CONTENT_PATHS.menus : CONTENT_PATHS.redirects;
  }

  async get(file: SiteFileKey): Promise<unknown> {
    const existing = await this.client.getFile(this.pathFor(file));
    if (!existing) return null;
    try {
      return JSON.parse(existing.content) as unknown;
    } catch {
      throw new UpstreamError(`The ${file} file in GitHub is not valid JSON.`);
    }
  }

  async commit(file: SiteFileKey, value: unknown, message: string): Promise<{ sha: string }> {
    const path = this.pathFor(file);
    const existing = await this.client.getFile(path);
    return this.client.putFile(path, `${JSON.stringify(value, null, 2)}\n`, message, existing?.sha);
  }
}

export type { EntryFrontmatter };

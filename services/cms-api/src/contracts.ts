import type { ArticleFrontmatter, EntryKind, PageFrontmatter } from "@voltpath/content-model";

export type EntryFrontmatter = ArticleFrontmatter | PageFrontmatter;

export interface StoredEntry {
  kind: EntryKind;
  id: string;
  frontmatter: EntryFrontmatter;
  body: string;
  markdown: string;
}

export interface DraftRecord {
  kind: EntryKind;
  id: string;
  frontmatter: EntryFrontmatter;
  body: string;
  updatedAt: string;
}

export interface ContentStore {
  list(kind: EntryKind): Promise<StoredEntry[]>;
  get(kind: EntryKind, id: string): Promise<StoredEntry | null>;
  commit(kind: EntryKind, id: string, markdown: string, message: string): Promise<{ sha: string }>;
}

export interface DraftStore {
  get(kind: EntryKind, id: string): Promise<DraftRecord | null>;
  put(kind: EntryKind, id: string, payload: { frontmatter: EntryFrontmatter; body: string }): Promise<DraftRecord>;
  delete(kind: EntryKind, id: string): Promise<void>;
  list(kind: EntryKind): Promise<DraftRecord[]>;
}

export interface MediaMetadata {
  id: string;
  objectKey: string;
  src: string;
  alt: string;
  contentType: string;
  bytes: number;
  createdAt: string;
}

export interface MediaObject {
  body: ReadableStream;
  contentType?: string;
  size?: number;
}

export interface MediaService {
  upload(file: File, alt: string): Promise<MediaMetadata>;
  list(): Promise<MediaMetadata[]>;
  getObject(objectKey: string): Promise<MediaObject | null>;
}

export type SiteFileKey = "menus" | "redirects";

export interface SiteFilesStore {
  get(file: SiteFileKey): Promise<unknown>;
  commit(file: SiteFileKey, value: unknown, message: string): Promise<{ sha: string }>;
}

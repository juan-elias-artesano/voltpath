import type {
  ArticleFrontmatter,
  MenuConfig,
  PageFrontmatter,
  RedirectRule
} from "@voltpath/content-model";

export type EntryKind = "article" | "page";
export type EntryFrontmatter = ArticleFrontmatter | PageFrontmatter;

export interface EntrySummary {
  kind: EntryKind;
  id: string;
  title: string;
  description: string;
  topic: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  published: boolean;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
}

export interface EntryDetail {
  kind: EntryKind;
  id: string;
  published: boolean;
  hasDraft: boolean;
  frontmatter: EntryFrontmatter;
  body: string;
  updatedAt: string | null;
}

export interface Me {
  login: string;
  sub: string;
  id?: number;
}

export interface Health {
  ok: boolean;
  environment: string;
  repo: string;
  devAuth: boolean;
  fixture: boolean;
}

export interface SettingsInfo {
  repo: string;
  branch: string;
  environment: string;
  mediaBase: string;
  fixture: boolean;
  githubConfigured: boolean;
}

export interface MediaItem {
  id: string;
  objectKey: string;
  src: string;
  alt: string;
  contentType: string;
  bytes: number;
  createdAt: string;
}

export interface PublishResult {
  ok: true;
  kind: EntryKind;
  id: string;
  sha: string;
  cleanupWarning?: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ErrorPayload {
  error?: { code?: string; message?: string; fields?: Record<string, string> };
}

/**
 * Fetch JSON from the same-origin CMS API. Errors are parsed into ApiError so
 * screens can show validation messages without ever exposing server internals.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.headers ?? {})
      }
    });
  } catch {
    throw new ApiError(0, "network_error", "The admin API could not be reached. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!response.ok) {
    const details = (payload as ErrorPayload | null)?.error;
    const error = new ApiError(
      response.status,
      typeof details?.code === "string" ? details.code : "http_error",
      typeof details?.message === "string" ? details.message : `The server returned HTTP ${response.status}.`,
      details?.fields
    );
    if (response.status === 401 && path !== "/api/auth/me" && typeof window !== "undefined") {
      window.dispatchEvent(new Event("vp:unauthorized"));
    }
    throw error;
  }
  return payload as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export interface MenusResponse {
  menus: MenuConfig;
}

export interface RedirectsResponse {
  redirects: RedirectRule[];
}

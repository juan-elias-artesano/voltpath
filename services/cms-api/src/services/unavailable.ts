import type {
  ContentStore,
  DraftStore,
  EntryFrontmatter,
  MediaMetadata,
  MediaObject,
  MediaService,
  SiteFileKey,
  SiteFilesStore
} from "../contracts";
import { ConfigurationError } from "../lib/errors";

const message = "The CMS storage is not configured on this Worker yet. Add the Cloudflare bindings and GitHub App secrets described in docs/deployment.md.";

export class UnavailableContentStore implements ContentStore {
  async list(): Promise<never> { throw new ConfigurationError(message); }
  async get(): Promise<never> { throw new ConfigurationError(message); }
  async commit(): Promise<never> { throw new ConfigurationError(message); }
}

export class UnavailableDraftStore implements DraftStore {
  async get(): Promise<never> { throw new ConfigurationError(message); }
  async put(_kind: "article" | "page", _id: string, _payload: { frontmatter: EntryFrontmatter; body: string }): Promise<never> { throw new ConfigurationError(message); }
  async delete(): Promise<never> { throw new ConfigurationError(message); }
  async list(): Promise<never> { throw new ConfigurationError(message); }
}

export class UnavailableMediaService implements MediaService {
  async upload(): Promise<never> { throw new ConfigurationError(message); }
  async list(): Promise<never> { throw new ConfigurationError(message); }
  async getObject(): Promise<MediaObject | null> { throw new ConfigurationError(message); }
}

export class UnavailableSiteFilesStore implements SiteFilesStore {
  async get(_file: SiteFileKey): Promise<never> { throw new ConfigurationError(message); }
  async commit(_file: SiteFileKey, _value: unknown, _message: string): Promise<never> { throw new ConfigurationError(message); }
}

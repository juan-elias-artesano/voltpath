import type {
  ContentStore,
  DraftStore,
  MediaService,
  SiteFilesStore
} from "./contracts";
import type { Env } from "./types";

export interface AppDependencies {
  env: Env;
  now?: () => Date;
  fetchImpl?: typeof fetch;
  randomState?: () => string;
  contentStore: ContentStore;
  siteFilesStore: SiteFilesStore;
  draftStore: DraftStore;
  mediaService: MediaService;
}

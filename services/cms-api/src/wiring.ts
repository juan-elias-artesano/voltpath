import { fixtureModeEnabled } from "./env";
import { D1DraftStore } from "./services/drafts";
import { FixtureContentStore, FixtureSiteFilesStore } from "./services/fixture-store";
import { GitHubAppTokenProvider } from "./services/github-token";
import { GitHubClient } from "./services/github-client";
import { GitHubContentStore, GitHubSiteFilesStore } from "./services/github-store";
import { D1MediaService } from "./services/media";
import {
  UnavailableContentStore,
  UnavailableDraftStore,
  UnavailableMediaService,
  UnavailableSiteFilesStore
} from "./services/unavailable";
import type { AppDependencies } from "./dependencies";
import type { Env } from "./types";

function githubAppConfigured(env: Env): boolean {
  return Boolean(
    env.GITHUB_OWNER &&
      env.GITHUB_REPO &&
      env.GITHUB_APP_ID &&
      env.GITHUB_INSTALLATION_ID &&
      env.GITHUB_APP_PRIVATE_KEY
  );
}

export function createDependencies(env: Env): AppDependencies {
  const now = () => new Date();
  let contentStore: AppDependencies["contentStore"];
  let siteFilesStore: AppDependencies["siteFilesStore"];

  if (fixtureModeEnabled(env)) {
    contentStore = new FixtureContentStore();
    siteFilesStore = new FixtureSiteFilesStore();
  } else if (githubAppConfigured(env)) {
    const tokens = new GitHubAppTokenProvider({
      appId: env.GITHUB_APP_ID!,
      installationId: env.GITHUB_INSTALLATION_ID!,
      privateKeyPem: env.GITHUB_APP_PRIVATE_KEY!,
      now: () => now().getTime()
    });
    const client = new GitHubClient({
      owner: env.GITHUB_OWNER!,
      repo: env.GITHUB_REPO!,
      branch: env.GITHUB_BRANCH ?? "main",
      token: () => tokens.getToken()
    });
    contentStore = new GitHubContentStore(client);
    siteFilesStore = new GitHubSiteFilesStore(client);
  } else {
    contentStore = new UnavailableContentStore();
    siteFilesStore = new UnavailableSiteFilesStore();
  }

  const draftStore = env.DB ? new D1DraftStore(env.DB, now) : new UnavailableDraftStore();
  const mediaService =
    env.DB && env.MEDIA
      ? new D1MediaService(env.DB, env.MEDIA, env.PUBLIC_MEDIA_URL || "/api/media", now)
      : new UnavailableMediaService();

  return {
    env,
    now,
    randomState: () => crypto.randomUUID(),
    contentStore,
    siteFilesStore,
    draftStore,
    mediaService
  };
}

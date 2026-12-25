import type { Env } from "./types";

export function isDevelopment(env: Env): boolean {
  return env.ENVIRONMENT === "development";
}

export function devAuthEnabled(env: Env): boolean {
  return isDevelopment(env) && env.DEV_AUTH === "true" && Boolean(env.SESSION_SECRET);
}

export function fixtureModeEnabled(env: Env): boolean {
  return devAuthEnabled(env) && env.CONTENT_BACKEND === "fixture";
}

export function repoSlug(env: Env): string {
  return `${env.GITHUB_OWNER ?? "unknown"}/${env.GITHUB_REPO ?? "unknown"}`;
}

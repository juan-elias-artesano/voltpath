export interface Env {
  DB?: D1Database;
  MEDIA?: R2Bucket;
  ASSETS?: Fetcher;
  ENVIRONMENT?: string;
  DEV_AUTH?: string;
  CONTENT_BACKEND?: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
  GITHUB_APP_ID?: string;
  GITHUB_INSTALLATION_ID?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  ALLOWED_GITHUB_LOGIN?: string;
  SESSION_SECRET?: string;
  PUBLIC_MEDIA_URL?: string;
}

import type { Health, SettingsInfo } from "../api";
import { apiFetch, errorMessage } from "../api";
import { useEffect, useState } from "preact/hooks";

import { Link } from "../components/Link";
import { Notice } from "../components/Notice";

export function Settings() {
  const [settings, setSettings] = useState<SettingsInfo | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiFetch<SettingsInfo>("/api/settings"), apiFetch<Health>("/api/health")])
      .then(([settingsData, healthData]) => {
        setSettings(settingsData);
        setHealth(healthData);
      })
      .catch((reason) => setError(errorMessage(reason)));
  }, []);

  return (
    <div>
      <div class="page-head">
        <div>
          <p class="admin-eyebrow">Site</p>
          <h1>Settings</h1>
          <p class="admin-lead">Read-only connection details. Secrets are set on the Worker with Wrangler, never in this browser.</p>
        </div>
      </div>
      {error ? <Notice kind="error" title="Could not read settings">{error}</Notice> : null}
      <div class="admin-grid-2">
        <section class="admin-panel">
          <p class="admin-eyebrow">Publishing target</p>
          <h2 class="panel-title">GitHub → build → static site</h2>
          {settings ? (
            <dl class="setup-list setup-list--roomy">
              <div><dt>Repository</dt><dd>{settings.repo}</dd></div>
              <div><dt>Branch</dt><dd>{settings.branch}</dd></div>
              <div><dt>Environment</dt><dd>{settings.environment}</dd></div>
              <div><dt>Media base URL</dt><dd>{settings.mediaBase}</dd></div>
              <div><dt>GitHub App</dt><dd>{settings.githubConfigured ? "Configured" : "Not configured"}</dd></div>
              <div><dt>Content adapter</dt><dd>{settings.fixture ? "Local fixtures (not persisted)" : "GitHub repository"}</dd></div>
            </dl>
          ) : (
            <div class="empty-state">Reading configuration…</div>
          )}
        </section>
        <section class="admin-panel">
          <p class="admin-eyebrow">Runtime</p>
          <h2 class="panel-title">Worker health</h2>
          {health ? (
            <dl class="setup-list setup-list--roomy">
              <div><dt>API</dt><dd>Responding</dd></div>
              <div><dt>Environment</dt><dd>{health.environment}</dd></div>
              <div><dt>Repository</dt><dd>{health.repo}</dd></div>
              <div><dt>Dev sign-in</dt><dd>{health.devAuth ? "Enabled (local only)" : "Disabled"}</dd></div>
            </dl>
          ) : (
            <div class="empty-state">Waiting for /api/health…</div>
          )}
          <div class="workspace-actions">
            <Link href="/media" class="admin-btn admin-btn--secondary admin-btn--small">Media library</Link>
            <Link href="/" class="admin-btn admin-btn--ghost admin-btn--small">Back to overview</Link>
          </div>
          <p class="workspace-note">
            To change these values, update Cloudflare variables/secrets and redeploy the Worker. The deployment guide lists each binding and secret.
          </p>
        </section>
      </div>
    </div>
  );
}

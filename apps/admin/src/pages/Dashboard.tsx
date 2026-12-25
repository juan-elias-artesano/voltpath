import type { EntrySummary, MediaItem, SettingsInfo } from "../api";
import { apiFetch, errorMessage } from "../api";
import { useEffect, useState } from "preact/hooks";

import { Link } from "../components/Link";
import { Notice } from "../components/Notice";

export function Dashboard() {
  const [articles, setArticles] = useState<EntrySummary[]>([]);
  const [pages, setPages] = useState<EntrySummary[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [settings, setSettings] = useState<SettingsInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch<{ items: EntrySummary[] }>("/api/entries?kind=article"),
      apiFetch<{ items: EntrySummary[] }>("/api/entries?kind=page"),
      apiFetch<{ items: MediaItem[] }>("/api/media"),
      apiFetch<SettingsInfo>("/api/settings")
    ])
      .then(([articleData, pageData, mediaData, settingsData]) => {
        if (cancelled) return;
        setArticles(articleData.items);
        setPages(pageData.items);
        setMedia(mediaData.items);
        setSettings(settingsData);
      })
      .catch((reason) => {
        if (!cancelled) setError(errorMessage(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const recent = [...articles, ...pages]
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
    .slice(0, 6);
  const drafts = [...articles, ...pages].filter((entry) => entry.hasDraft || !entry.published).length;

  return (
    <div>
      <div class="page-head">
        <div>
          <p class="admin-eyebrow">Overview</p>
          <h1>Publishing desk</h1>
          <p class="admin-lead">Everything that goes live starts as a draft here and becomes a Git commit you can review.</p>
        </div>
        <div class="page-actions">
          <Link href="/articles/new" class="admin-btn admin-btn--primary">New article</Link>
          <Link href="/pages/new" class="admin-btn admin-btn--secondary">New page</Link>
        </div>
      </div>

      {error ? <Notice kind="error" title="Could not load the dashboard">{error}</Notice> : null}

      <div class="stat-grid" aria-busy={loading}>
        <div class="stat-card">
          <span class="stat-label">Articles</span>
          <strong class="stat-value">{loading ? "—" : articles.length}</strong>
          <span class="stat-note">{articles.filter((entry) => entry.published).length} published</span>
        </div>
        <div class="stat-card stat-card--lime">
          <span class="stat-label">Open drafts</span>
          <strong class="stat-value">{loading ? "—" : drafts}</strong>
          <span class="stat-note">New or unpublished changes</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Pages</span>
          <strong class="stat-value">{loading ? "—" : pages.length}</strong>
          <span class="stat-note">Trust and policy content</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Media</span>
          <strong class="stat-value">{loading ? "—" : media.length}</strong>
          <span class="stat-note">Images in R2</span>
        </div>
      </div>

      <div class="admin-grid-2">
        <section class="admin-panel">
          <div class="panel-head">
            <div>
              <p class="admin-eyebrow">Recently touched</p>
              <h2 class="panel-title">Continue where you left off</h2>
            </div>
            <Link href="/articles" class="text-button">All articles →</Link>
          </div>
          {recent.length === 0 && !loading ? (
            <div class="empty-state">No content yet. Start with a draft article.</div>
          ) : (
            <ul class="recent-list">
              {recent.map((entry) => (
                <li key={`${entry.kind}:${entry.id}`}>
                  <Link href={`/${entry.kind === "article" ? "articles" : "pages"}/${entry.id}`} class="recent-item">
                    <span class="recent-kind">{entry.kind === "article" ? "Article" : "Page"}</span>
                    <strong>{entry.title}</strong>
                    <span class="recent-meta">
                      {!entry.published ? "Draft only" : entry.hasDraft ? "Draft changes" : "Published"}
                      {entry.updatedAt ? ` · ${entry.updatedAt.slice(0, 10)}` : ""}
                    </span>
                    <span class="recent-arrow" aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section class="admin-panel workspace-panel">
          <p class="admin-eyebrow">Workspace</p>
          <h2 class="panel-title">Your publishing setup</h2>
          {settings ? (
            <dl class="setup-list">
              <div><dt>Repository</dt><dd>{settings.repo}</dd></div>
              <div><dt>Branch</dt><dd>{settings.branch}</dd></div>
              <div><dt>Media base</dt><dd>{settings.mediaBase}</dd></div>
              <div><dt>Mode</dt><dd>{settings.fixture ? "Local fixture preview" : settings.githubConfigured ? "GitHub App connected" : "Setup needed"}</dd></div>
            </dl>
          ) : (
            <p class="muted-text">{loading ? "Reading configuration…" : "Configuration is unavailable."}</p>
          )}
          <div class="workspace-actions">
            <Link href="/media" class="admin-btn admin-btn--secondary admin-btn--small">Upload media</Link>
            <Link href="/settings" class="admin-btn admin-btn--ghost admin-btn--small">Connection settings</Link>
          </div>
          <p class="workspace-note">Local fixture changes live in this browser session only. GitHub commits persist and trigger a rebuild.</p>
        </section>
      </div>
    </div>
  );
}

import type { EntryKind, EntrySummary } from "../api";
import { apiFetch, errorMessage } from "../api";
import { useEffect, useState } from "preact/hooks";

import { Link } from "../components/Link";
import { Notice } from "../components/Notice";

export function EntryList({ kind }: { kind: EntryKind }) {
  const [items, setItems] = useState<EntrySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "published" | "drafts">("all");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<{ items: EntrySummary[] }>(`/api/entries?kind=${kind}`)
      .then((data) => {
        if (!cancelled) setItems(data.items);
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
  }, [kind]);

  const noun = kind === "article" ? "article" : "page";
  const basePath = kind === "article" ? "/articles" : "/pages";
  const needle = search.trim().toLowerCase();
  const visible = items.filter((item) => {
    if (needle && !`${item.title} ${item.id}`.toLowerCase().includes(needle)) return false;
    if (status === "published") return item.published;
    if (status === "drafts") return item.hasDraft || !item.published;
    return true;
  });

  return (
    <div>
      <div class="page-head">
        <div>
          <p class="admin-eyebrow">Content</p>
          <h1>{kind === "article" ? "Articles" : "Pages"}</h1>
          <p class="admin-lead">
            {kind === "article"
              ? "Long-form guides and explainers. Published files live in Git; drafts stay local until you publish."
              : "Core and trust pages such as About, Privacy and Contact. These have their own simpler schema."}
          </p>
        </div>
        <div class="page-actions">
          <Link href={`${basePath}/new`} class="admin-btn admin-btn--primary">New {noun}</Link>
        </div>
      </div>

      {error ? <Notice kind="error" title={`Could not load ${noun}s`}>{error}</Notice> : null}

      <div class="admin-panel list-panel">
        <div class="toolbar-row">
          <label class="search-field">
            <span class="sr-only">Search {noun}s</span>
            <input
              class="admin-input"
              type="search"
              placeholder={`Search ${noun}s by title or slug`}
              value={search}
              onInput={(event) => setSearch(event.currentTarget.value)}
            />
          </label>
          <div class="segmented" role="group" aria-label="Filter by status">
            {([
              ["all", "All"],
              ["published", "Published"],
              ["drafts", "Drafts"]
            ] as const).map(([value, label]) => (
              <button
                type="button"
                class={status === value ? "segmented__item is-active" : "segmented__item"}
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
                key={value}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div class="empty-state">Loading your {noun}s…</div>
        ) : visible.length === 0 ? (
          <div class="empty-state">
            {items.length === 0 ? `No ${noun}s yet. Create the first one.` : "No entries match these filters."}
          </div>
        ) : (
          <div class="table-scroll">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Status</th>
                  <th scope="col">Topic</th>
                  <th scope="col">Updated</th>
                  <th scope="col"><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link href={`${basePath}/${item.id}`} class="entry-title-link">{item.title}</Link>
                      <span class="entry-id">/{item.kind === "article" ? "guides" : ""}{item.kind === "article" ? "/" : ""}{item.id}/</span>
                    </td>
                    <td>
                      {!item.published ? (
                        <span class="status-badge status-badge--draft">Draft only</span>
                      ) : item.hasDraft ? (
                        <span class="status-badge status-badge--changes">Draft changes</span>
                      ) : (
                        <span class="status-badge status-badge--published">Published</span>
                      )}
                    </td>
                    <td><span class="muted-text">{item.topic ?? "—"}</span></td>
                    <td><span class="muted-text">{item.updatedAt ? item.updatedAt.slice(0, 10) : "—"}</span></td>
                    <td class="cell-action"><Link href={`${basePath}/${item.id}`} class="text-button">Edit →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

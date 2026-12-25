import { redirectsSchema, type RedirectRule } from "@voltpath/content-model";
import { useEffect, useState } from "preact/hooks";

import type { RedirectsResponse } from "../api";
import { apiFetch, errorMessage } from "../api";
import { Notice } from "../components/Notice";

const STATUSES: RedirectRule["status"][] = [301, 302, 307, 308];

export function RedirectEditor() {
  const [rows, setRows] = useState<RedirectRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<RedirectsResponse>("/api/redirects")
      .then((data) => {
        if (active) setRows(data.redirects);
      })
      .catch((reason) => {
        if (active) setError(errorMessage(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function change(index: number, patch: Partial<RedirectRule>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
    setDirty(true);
    setNotice("");
  }

  function add() {
    setRows((current) => [...current, { from: "/old-page/", to: "/guides/", status: 301 }]);
    setDirty(true);
    setNotice("");
  }

  function remove(index: number) {
    setRows((current) => current.filter((_, rowIndex) => rowIndex !== index));
    setDirty(true);
    setNotice("");
  }

  async function save() {
    setError("");
    setNotice("");
    const parsed = redirectsSchema.safeParse(rows);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(
        `${issue?.path.join(".") || "Redirects"}: ${issue?.message ?? "Check the rules and try again."} Sources must be unique local paths; targets must be local paths or https URLs.`
      );
      return;
    }
    setSaving(true);
    try {
      await apiFetch<RedirectsResponse>("/api/redirects", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data)
      });
      setRows(parsed.data);
      setDirty(false);
      setNotice("Redirects saved. The next public build will generate the Cloudflare redirect rules.");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div class="admin-panel"><div class="empty-state">Loading redirects…</div></div>;

  return (
    <div>
      <div class="page-head">
        <div>
          <p class="admin-eyebrow">Site</p>
          <h1>Redirects</h1>
          <p class="admin-lead">
            Send an old URL to a new one with a permanent or temporary HTTP redirect. Up to 200 rules;
            the build writes Cloudflare&apos;s <code>_redirects</code> file.
          </p>
        </div>
        <div class="page-actions">
          <button type="button" class="admin-btn admin-btn--secondary" onClick={add}>+ Add redirect</button>
        </div>
      </div>
      {error ? <Notice kind="error" title="Redirects not saved">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}
      <section class="admin-panel">
        {rows.length === 0 ? (
          <div class="empty-state">No redirects yet. That is healthy for a new site.</div>
        ) : (
          <div class="edit-rows">
            {rows.map((row, index) => (
              <div class="edit-row edit-row--redirect" key={index}>
                <label class="editor-field">
                  <span>From path</span>
                  <input class="admin-input" value={row.from} placeholder="/old-page/" onInput={(event) => change(index, { from: event.currentTarget.value })} />
                </label>
                <label class="editor-field">
                  <span>To path or URL</span>
                  <input class="admin-input" value={row.to} placeholder="/guides/new-page/" onInput={(event) => change(index, { to: event.currentTarget.value })} />
                </label>
                <label class="editor-field edit-row__status">
                  <span>Status</span>
                  <select class="admin-input" value={row.status} onChange={(event) => change(index, { status: Number(event.currentTarget.value) as RedirectRule["status"] })}>
                    {STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}
                  </select>
                </label>
                <div class="row-actions">
                  <button type="button" class="icon-button icon-button--danger" aria-label={`Remove redirect ${index + 1}`} onClick={() => remove(index)}>×</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <div class="sticky-save">
        <span>{dirty ? "You have unsaved redirect changes." : "Redirects are up to date."}</span>
        <button type="button" class="admin-btn admin-btn--primary" disabled={!dirty || saving} onClick={save}>
          {saving ? "Saving…" : "Save redirects"}
        </button>
      </div>
    </div>
  );
}

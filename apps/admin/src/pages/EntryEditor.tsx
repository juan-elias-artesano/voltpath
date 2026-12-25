import {
  isValidSlug,
  TOPICS,
  type ArticleFrontmatter,
  type PageFrontmatter,
  type TopicSlug
} from "@voltpath/content-model";
import { useEffect, useRef, useState } from "preact/hooks";

import type { EntryDetail, EntryKind, PublishResult } from "../api";
import { ApiError, apiFetch, errorMessage } from "../api";
import { Link } from "../components/Link";
import { Notice } from "../components/Notice";
import { renderMarkdownPreview } from "../lib/markdown";
import { publicPageUrl } from "../lib/public-url";
import { navigate } from "../router";

interface EditorState {
  title: string;
  description: string;
  topic: TopicSlug;
  tags: string;
  author: string;
  publishedAt: string;
  updatedAt: string;
  featured: boolean;
  imageSrc: string;
  imageAlt: string;
  seoTitle: string;
  seoDescription: string;
  seoCanonical: string;
  seoNoindex: boolean;
  body: string;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyForm(): EditorState {
  return {
    title: "",
    description: "",
    topic: "solar",
    tags: "",
    author: "voltpath-editorial",
    publishedAt: today(),
    updatedAt: "",
    featured: false,
    imageSrc: "",
    imageAlt: "",
    seoTitle: "",
    seoDescription: "",
    seoCanonical: "",
    seoNoindex: false,
    body: ""
  };
}

function formFromEntry(kind: EntryKind, entry: EntryDetail): EditorState {
  const base = emptyForm();
  const seo = entry.frontmatter.seo;
  const seoFields = {
    seoTitle: seo?.title ?? "",
    seoDescription: seo?.description ?? "",
    seoCanonical: seo?.canonical ?? "",
    seoNoindex: seo?.noindex ?? false
  };
  if (kind === "article") {
    const value = entry.frontmatter as ArticleFrontmatter;
    return {
      ...base,
      ...seoFields,
      title: value.title,
      description: value.description,
      topic: value.topic,
      tags: value.tags.join(", "),
      author: value.author,
      publishedAt: value.publishedAt,
      updatedAt: value.updatedAt ?? "",
      featured: value.featured,
      imageSrc: value.image?.src ?? "",
      imageAlt: value.image?.alt ?? "",
      body: entry.body
    };
  }
  const value = entry.frontmatter as PageFrontmatter;
  return {
    ...base,
    ...seoFields,
    title: value.title,
    description: value.description,
    updatedAt: value.updatedAt ?? "",
    body: entry.body
  };
}

function buildPayload(kind: EntryKind, form: EditorState): { frontmatter: Record<string, unknown>; body: string } {
  const seo: Record<string, unknown> = {};
  if (form.seoTitle.trim()) seo.title = form.seoTitle.trim();
  if (form.seoDescription.trim()) seo.description = form.seoDescription.trim();
  if (form.seoCanonical.trim()) seo.canonical = form.seoCanonical.trim();
  if (form.seoNoindex) seo.noindex = true;
  const hasSeo = Object.keys(seo).length > 0;

  if (kind === "article") {
    const image =
      form.imageSrc.trim() || form.imageAlt.trim()
        ? { src: form.imageSrc.trim(), alt: form.imageAlt.trim() }
        : undefined;
    return {
      frontmatter: {
        title: form.title,
        description: form.description,
        publishedAt: form.publishedAt,
        ...(form.updatedAt ? { updatedAt: form.updatedAt } : {}),
        author: form.author.trim() || "voltpath-editorial",
        topic: form.topic,
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        featured: form.featured,
        ...(image ? { image } : {}),
        ...(hasSeo ? { seo } : {}),
        draft: false
      },
      body: form.body
    };
  }

  return {
    frontmatter: {
      title: form.title,
      description: form.description,
      ...(form.updatedAt ? { updatedAt: form.updatedAt } : {}),
      ...(hasSeo ? { seo } : {})
    },
    body: form.body
  };
}

interface Props {
  kind: EntryKind;
  id?: string;
}

export function EntryEditor({ kind, id }: Props) {
  const isNew = !id;
  const [form, setForm] = useState<EditorState>(() => emptyForm());
  const [newSlug, setNewSlug] = useState("");
  const [published, setPublished] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [busy, setBusy] = useState<"" | "save" | "publish" | "discard">("");
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [confirmingPublish, setConfirmingPublish] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const slug = id ?? newSlug;
  const basePath = kind === "article" ? "/articles" : "/pages";
  const noun = kind === "article" ? "article" : "page";
  const slugLocked = Boolean(id) || published;

  useEffect(() => {
    let active = true;
    setError("");
    setFieldErrors({});
    setNotice("");
    if (isNew) {
      setForm(emptyForm());
      setPublished(false);
      setHasDraft(false);
      setDirty(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<EntryDetail>(`/api/entries/${kind}/${id}`)
      .then((entry) => {
        if (!active) return;
        setForm(formFromEntry(kind, entry));
        setPublished(entry.published);
        setHasDraft(entry.hasDraft);
        setDirty(false);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(errorMessage(reason));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [kind, id, isNew, reloadKey]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update<K extends keyof EditorState>(key: K, value: EditorState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setDirty(true);
    setNotice("");
  }

  function applyApiError(reason: unknown) {
    setError(errorMessage(reason));
    setFieldErrors(reason instanceof ApiError && reason.fields ? reason.fields : {});
  }

  function requireSlug(): string | null {
    if (!slug || !isValidSlug(slug)) {
      setError("Choose a lowercase slug using letters, numbers and single hyphens, for example is-a-battery-worth-it.");
      return null;
    }
    return slug;
  }

  async function saveDraft() {
    const currentSlug = requireSlug();
    if (!currentSlug) return;
    setBusy("save");
    setError("");
    setFieldErrors({});
    setNotice("");
    try {
      const result = await apiFetch<{ updatedAt: string }>(`/api/drafts/${kind}/${currentSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(kind, form))
      });
      setHasDraft(true);
      setDirty(false);
      setNotice(`Draft saved at ${new Date(result.updatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. The published site has not changed.`);
    } catch (reason) {
      applyApiError(reason);
    } finally {
      setBusy("");
    }
  }

  async function publish() {
    const currentSlug = requireSlug();
    if (!currentSlug) {
      setConfirmingPublish(false);
      return;
    }
    setBusy("publish");
    setError("");
    setFieldErrors({});
    setNotice("");
    try {
      const result = await apiFetch<PublishResult>("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id: currentSlug, ...buildPayload(kind, form) })
      });
      setPublished(true);
      setHasDraft(false);
      setDirty(false);
      setConfirmingPublish(false);
      if (isNew) window.history.replaceState({}, "", `${basePath}/${currentSlug}`);
      setNotice(
        result.cleanupWarning ??
          `Published. Commit ${result.sha.slice(0, 7)} is the new source of truth; the public site will rebuild from it.`
      );
    } catch (reason) {
      setConfirmingPublish(false);
      applyApiError(reason);
    } finally {
      setBusy("");
    }
  }

  async function discardDraft() {
    const currentSlug = requireSlug();
    if (!currentSlug) return;
    setBusy("discard");
    setError("");
    setFieldErrors({});
    setNotice("");
    try {
      await apiFetch(`/api/drafts/${kind}/${currentSlug}`, { method: "DELETE" });
      setConfirmingDiscard(false);
      if (!published) {
        navigate(basePath);
        return;
      }
      setHasDraft(false);
      setNotice("Draft discarded. Showing the published version.");
      setReloadKey((key) => key + 1);
    } catch (reason) {
      applyApiError(reason);
    } finally {
      setBusy("");
    }
  }

  function insertMarkdown(before: string, after = "", placeholder = "text") {
    const element = bodyRef.current;
    if (!element) return;
    const start = element.selectionStart ?? form.body.length;
    const end = element.selectionEnd ?? form.body.length;
    const selected = form.body.slice(start, end) || placeholder;
    const next = `${form.body.slice(0, start)}${before}${selected}${after}${form.body.slice(end)}`;
    update("body", next);
    window.requestAnimationFrame(() => {
      element.focus();
      const cursor = start + before.length + selected.length + after.length;
      element.setSelectionRange(cursor, cursor);
    });
  }

  if (loading) {
    return <div class="admin-panel"><div class="empty-state">Loading {noun}…</div></div>;
  }

  const publicHref = isValidSlug(slug) ? (kind === "article" ? `/guides/${slug}/` : `/${slug}/`) : null;
  const publicPageHref = publicPageUrl(import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined, publicHref);
  const errorEntries = Object.entries(fieldErrors);

  return (
    <div>
      <div class="editor-head">
        <div>
          <Link href={basePath} class="back-link">← All {noun}s</Link>
          <p class="admin-eyebrow">{isNew && !published ? `New ${noun}` : `Edit ${noun}`}</p>
          <h1>{form.title.trim() || `Untitled ${noun}`}</h1>
          <div class="editor-status-line">
            {!published ? (
              <span class="status-badge status-badge--draft">Draft only</span>
            ) : hasDraft ? (
              <span class="status-badge status-badge--changes">Draft changes</span>
            ) : (
              <span class="status-badge status-badge--published">Published</span>
            )}
            {dirty ? <span class="unsaved-marker">Unsaved changes</span> : null}
            {published && publicPageHref ? (
              <a href={publicPageHref} target="_blank" rel="noreferrer" class="text-button">View public page ↗</a>
            ) : null}
          </div>
        </div>
      </div>

      {error ? (
        <Notice kind="error" title="The change was not saved">
          <p>{error}</p>
          {errorEntries.length > 0 ? (
            <ul class="error-list">
              {errorEntries.map(([field, message]) => <li key={field}><code>{field}</code>: {message}</li>)}
            </ul>
          ) : null}
        </Notice>
      ) : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <div class="editor-layout">
        <div class="editor-main">
          <section class="admin-panel form-panel">
            <div class="panel-head">
              <div>
                <p class="admin-eyebrow">Basics</p>
                <h2 class="panel-title">What is this {noun} about?</h2>
              </div>
            </div>
            <div class="field-grid">
              <label class="editor-field editor-field--full">
                <span>Slug</span>
                <input
                  class="admin-input"
                  value={slug}
                  readOnly={slugLocked}
                  placeholder={kind === "article" ? "is-a-home-battery-worth-it-uk" : "about"}
                  onInput={(event) => {
                    if (!slugLocked) {
                      setNewSlug(event.currentTarget.value);
                      setDirty(true);
                    }
                  }}
                />
                <small class="field-hint">
                  {slugLocked
                    ? "The slug is part of the public URL. To change it later, create a new entry and add a redirect."
                    : "Lowercase letters, numbers and hyphens only. This becomes the public URL."}
                </small>
              </label>

              <label class="editor-field editor-field--full">
                <span>Title <em>required</em></span>
                <input
                  class="admin-input"
                  value={form.title}
                  aria-invalid={fieldErrors.title ? "true" : undefined}
                  onInput={(event) => update("title", event.currentTarget.value)}
                />
                <small class="field-hint">The H1 and default browser title. 3–100 characters.</small>
                {fieldErrors.title ? <small class="field-error">{fieldErrors.title}</small> : null}
              </label>

              <label class="editor-field editor-field--full">
                <span>Description <em>required</em></span>
                <textarea
                  class="admin-input admin-textarea"
                  rows={3}
                  value={form.description}
                  aria-invalid={fieldErrors.description ? "true" : undefined}
                  onInput={(event) => update("description", event.currentTarget.value)}
                ></textarea>
                <div class="field-meta">
                  <small class="field-hint">
                    Used on cards, in search results and as the default social description. {kind === "article" ? "50–180" : "40–180"} characters.
                  </small>
                  <small class="char-count">{form.description.trim().length} / 180</small>
                </div>
                {fieldErrors.description ? <small class="field-error">{fieldErrors.description}</small> : null}
              </label>

              {kind === "article" ? (
                <>
                  <label class="editor-field">
                    <span>Topic</span>
                    <select
                      class="admin-input"
                      value={form.topic}
                      onInput={(event) => update("topic", event.currentTarget.value as TopicSlug)}
                    >
                      {TOPICS.map((topic) => <option value={topic.slug} key={topic.slug}>{topic.name}</option>)}
                    </select>
                  </label>
                  <label class="editor-field">
                    <span>Tags <em>optional</em></span>
                    <input
                      class="admin-input"
                      value={form.tags}
                      placeholder="solar, payback"
                      onInput={(event) => update("tags", event.currentTarget.value)}
                    />
                    <small class="field-hint">Comma separated, up to eight tags.</small>
                  </label>
                  <label class="editor-field">
                    <span>Author</span>
                    <input class="admin-input" value={form.author} onInput={(event) => update("author", event.currentTarget.value)} />
                  </label>
                  <label class="editor-field">
                    <span>Published date</span>
                    <input class="admin-input" type="date" value={form.publishedAt} onInput={(event) => update("publishedAt", event.currentTarget.value)} />
                    {fieldErrors.publishedAt ? <small class="field-error">{fieldErrors.publishedAt}</small> : null}
                  </label>
                  <label class="editor-field">
                    <span>Updated date <em>optional</em></span>
                    <input class="admin-input" type="date" value={form.updatedAt} onInput={(event) => update("updatedAt", event.currentTarget.value)} />
                    {fieldErrors.updatedAt ? <small class="field-error">{fieldErrors.updatedAt}</small> : null}
                  </label>
                  <label class="check-field">
                    <input type="checkbox" checked={form.featured} onChange={(event) => update("featured", event.currentTarget.checked)} />
                    <span>Feature on the homepage when selected</span>
                  </label>
                </>
              ) : (
                <label class="editor-field">
                  <span>Updated date <em>optional</em></span>
                  <input class="admin-input" type="date" value={form.updatedAt} onInput={(event) => update("updatedAt", event.currentTarget.value)} />
                  {fieldErrors.updatedAt ? <small class="field-error">{fieldErrors.updatedAt}</small> : null}
                </label>
              )}
            </div>
          </section>

          {kind === "article" ? (
            <section class="admin-panel form-panel">
              <div class="panel-head">
                <div>
                  <p class="admin-eyebrow">Hero image</p>
                  <h2 class="panel-title">Optional, with real alt text</h2>
                </div>
                <a href="/media" target="_blank" rel="noreferrer" class="text-button">Media library ↗</a>
              </div>
              <div class="field-grid">
                <label class="editor-field editor-field--full">
                  <span>Image URL</span>
                  <input
                    class="admin-input"
                    value={form.imageSrc}
                    placeholder="https://media.voltpath.co.uk/2026/12/…"
                    onInput={(event) => update("imageSrc", event.currentTarget.value)}
                  />
                  <small class="field-hint">Upload an image in Media, copy its URL and paste it here.</small>
                  {fieldErrors["image.src"] ? <small class="field-error">{fieldErrors["image.src"]}</small> : null}
                </label>
                <label class="editor-field editor-field--full">
                  <span>Alt text <em>required when an image is used</em></span>
                  <input
                    class="admin-input"
                    value={form.imageAlt}
                    placeholder="What the image shows, for someone who cannot see it"
                    onInput={(event) => update("imageAlt", event.currentTarget.value)}
                  />
                  {fieldErrors["image.alt"] ? <small class="field-error">{fieldErrors["image.alt"]}</small> : null}
                </label>
              </div>
            </section>
          ) : null}

          <section class="admin-panel form-panel">
            <div class="panel-head">
              <div>
                <p class="admin-eyebrow">Content</p>
                <h2 class="panel-title">Markdown body</h2>
              </div>
              <button type="button" class="admin-btn admin-btn--secondary admin-btn--small" onClick={() => setShowPreview((value) => !value)}>
                {showPreview ? "Edit Markdown" : "Preview rendered"}
              </button>
            </div>
            {!showPreview ? (
              <>
                <div class="markdown-toolbar" role="toolbar" aria-label="Markdown formatting">
                  <button type="button" onClick={() => insertMarkdown("## ", "", "Heading")}>H2</button>
                  <button type="button" onClick={() => insertMarkdown("**", "**", "bold text")}>B</button>
                  <button type="button" onClick={() => insertMarkdown("*", "*", "italic text")}>I</button>
                  <button type="button" onClick={() => insertMarkdown("[", "](https://)", "link text")}>Link</button>
                  <button type="button" onClick={() => insertMarkdown("- ", "", "List item")}>List</button>
                  <button type="button" onClick={() => insertMarkdown("> ", "", "Important note")}>Note</button>
                </div>
                <label class="sr-only" for="entry-body">Markdown body</label>
                <textarea
                  id="entry-body"
                  ref={bodyRef}
                  class="admin-input editor-textarea"
                  spellcheck={false}
                  value={form.body}
                  onInput={(event) => update("body", event.currentTarget.value)}
                  placeholder="Write the guide in Markdown. No scripts or raw iframes."
                ></textarea>
                <small class="field-hint">Markdown only. Use simple links, tables, lists and quotes. Scripts and iframes are rejected when saving.</small>
                {fieldErrors.body ? <small class="field-error">{fieldErrors.body}</small> : null}
              </>
            ) : (
              <div class="markdown-preview" dangerouslySetInnerHTML={{ __html: renderMarkdownPreview(form.body) }} />
            )}
          </section>

          <details class="admin-panel seo-panel">
            <summary>Search and social overrides <span>Optional</span></summary>
            <div class="field-grid">
              <label class="editor-field editor-field--full">
                <span>SEO title</span>
                <input class="admin-input" value={form.seoTitle} onInput={(event) => update("seoTitle", event.currentTarget.value)} />
                <small class="field-hint">Up to 70 characters. Leave blank to use the title.</small>
                {fieldErrors["seo.title"] ? <small class="field-error">{fieldErrors["seo.title"]}</small> : null}
              </label>
              <label class="editor-field editor-field--full">
                <span>SEO description</span>
                <textarea class="admin-input admin-textarea" rows={2} value={form.seoDescription} onInput={(event) => update("seoDescription", event.currentTarget.value)}></textarea>
                <small class="field-hint">Up to 160 characters. Leave blank to use the description.</small>
                {fieldErrors["seo.description"] ? <small class="field-error">{fieldErrors["seo.description"]}</small> : null}
              </label>
              <label class="editor-field editor-field--full">
                <span>Canonical URL <em>optional, https only</em></span>
                <input class="admin-input" value={form.seoCanonical} onInput={(event) => update("seoCanonical", event.currentTarget.value)} />
                {fieldErrors["seo.canonical"] ? <small class="field-error">{fieldErrors["seo.canonical"]}</small> : null}
              </label>
              <label class="check-field">
                <input type="checkbox" checked={form.seoNoindex} onChange={(event) => update("seoNoindex", event.currentTarget.checked)} />
                <span>Ask search engines not to index this page</span>
              </label>
            </div>
          </details>
        </div>

        <aside class="editor-sidebar">
          <section class="admin-panel save-panel">
            <p class="admin-eyebrow">Publishing</p>
            <h2 class="panel-title">
              {!published ? "Not published yet" : hasDraft ? "Unpublished changes" : "Up to date"}
            </h2>
            <p class="muted-text">
              {!published
                ? "Save a draft as often as you like. Publishing writes the Markdown file to GitHub main."
                : hasDraft
                  ? "Your draft is kept separately. The public page still shows the version in Git until you publish."
                  : "You are viewing the version committed to Git. Any edit will become a draft first."}
            </p>
            <div class="save-actions">
              <button type="button" class="admin-btn admin-btn--primary admin-btn--block" disabled={Boolean(busy)} onClick={() => setConfirmingPublish(true)}>
                {published ? "Publish changes" : "Publish"}
              </button>
              <button type="button" class="admin-btn admin-btn--secondary admin-btn--block" disabled={Boolean(busy)} onClick={saveDraft}>
                {busy === "save" ? "Saving draft…" : "Save draft"}
              </button>
              {hasDraft ? (
                <button type="button" class="admin-btn admin-btn--ghost admin-btn--block" disabled={Boolean(busy)} onClick={() => setConfirmingDiscard(true)}>
                  Discard draft
                </button>
              ) : null}
            </div>
            {confirmingPublish ? (
              <div class="confirm-box" role="group" aria-label="Confirm publish">
                <strong>Publish this {noun}?</strong>
                <p>
                  This commits the current form to GitHub main. Workers Builds will rebuild the public site from that commit.
                </p>
                <div class="confirm-actions">
                  <button type="button" class="admin-btn admin-btn--primary admin-btn--small" disabled={Boolean(busy)} onClick={publish}>
                    {busy === "publish" ? "Publishing…" : "Confirm publish"}
                  </button>
                  <button type="button" class="admin-btn admin-btn--ghost admin-btn--small" disabled={Boolean(busy)} onClick={() => setConfirmingPublish(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
            {confirmingDiscard ? (
              <div class="confirm-box confirm-box--danger" role="group" aria-label="Confirm discard draft">
                <strong>Discard this draft?</strong>
                <p>This removes the saved draft copy. The published page, if any, stays untouched.</p>
                <div class="confirm-actions">
                  <button type="button" class="admin-btn admin-btn--danger admin-btn--small" disabled={Boolean(busy)} onClick={discardDraft}>
                    {busy === "discard" ? "Discarding…" : "Discard draft"}
                  </button>
                  <button type="button" class="admin-btn admin-btn--ghost admin-btn--small" disabled={Boolean(busy)} onClick={() => setConfirmingDiscard(false)}>
                    Keep it
                  </button>
                </div>
              </div>
            ) : null}
          </section>
          <section class="admin-panel mini-help">
            <p class="admin-eyebrow">Good to know</p>
            <p>Paragraphs, lists, tables and links render through the same sanitised pipeline as the site. For calculators and partner blocks, edit the site components in code.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

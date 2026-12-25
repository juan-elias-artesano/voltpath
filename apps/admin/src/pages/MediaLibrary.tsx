import type { MediaItem } from "../api";
import { apiFetch, errorMessage } from "../api";
import { useEffect, useRef, useState } from "preact/hooks";

import { Notice } from "../components/Notice";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaLibrary() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [alt, setAlt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ items: MediaItem[] }>("/api/media")
      .then((data) => {
        if (active) setItems(data.items);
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

  async function upload(event: Event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!file) {
      setError("Choose an image file first.");
      return;
    }
    if (!alt.trim()) {
      setError("Add alt text that describes the image.");
      return;
    }
    const form = new FormData();
    form.set("file", file);
    form.set("alt", alt);
    setUploading(true);
    try {
      const item = await apiFetch<MediaItem>("/api/media", { method: "POST", body: form });
      setItems((current) => [item, ...current]);
      setAlt("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setNotice("Image uploaded. Copy its URL and paste it into an article's Hero image field.");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setUploading(false);
    }
  }

  async function copyUrl(item: MediaItem) {
    try {
      await navigator.clipboard.writeText(item.src);
      setCopied(item.id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      setError("Clipboard access was blocked. Select and copy the URL manually.");
    }
  }

  return (
    <div>
      <div class="page-head">
        <div>
          <p class="admin-eyebrow">Assets</p>
          <h1>Media</h1>
          <p class="admin-lead">
            Upload a raster image with useful alt text, then copy its URL into a hero image field.
          </p>
        </div>
      </div>

      {error ? <Notice kind="error" title="Media action failed">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <section class="admin-panel upload-panel">
        <div class="panel-head">
          <div>
            <p class="admin-eyebrow">Upload</p>
            <h2 class="panel-title">A real image, described plainly</h2>
          </div>
          <span class="upload-rule">JPEG · PNG · WebP · GIF · AVIF · max 8 MiB</span>
        </div>
        <form class="upload-form" onSubmit={upload}>
          <label class="editor-field">
            <span>Image file</span>
            <input
              ref={fileRef}
              class="admin-input file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              onChange={(event) => setFile(event.currentTarget.files?.[0] ?? null)}
            />
          </label>
          <label class="editor-field upload-alt">
            <span>Alt text <em>required</em></span>
            <input
              class="admin-input"
              value={alt}
              placeholder="Describe what is visible and why it matters"
              onInput={(event) => setAlt(event.currentTarget.value)}
            />
            <small class="field-hint">Up to 240 characters. Never describe an image as “image” or “photo”.</small>
          </label>
          <button class="admin-btn admin-btn--primary" type="submit" disabled={uploading}>
            {uploading ? "Uploading…" : "Upload image"}
          </button>
        </form>
      </section>

      <section class="admin-panel media-panel">
        <div class="panel-head">
          <div>
            <p class="admin-eyebrow">Library</p>
            <h2 class="panel-title">{items.length} image{items.length === 1 ? "" : "s"} in R2</h2>
          </div>
        </div>
        {loading ? (
          <div class="empty-state">Loading media…</div>
        ) : items.length === 0 ? (
          <div class="empty-state">No images uploaded yet. The first one can be a small hero or an original diagram export.</div>
        ) : (
          <div class="media-grid">
            {items.map((item) => (
              <article class="media-card" key={item.id}>
                <div class="media-card__image">
                  <img src={item.src} alt={item.alt} loading="lazy" />
                </div>
                <div class="media-card__body">
                  <strong>{item.alt}</strong>
                  <small>{formatBytes(item.bytes)} · {item.contentType.replace("image/", "").toUpperCase()}</small>
                  <code class="media-url">{item.src}</code>
                  <button type="button" class="admin-btn admin-btn--secondary admin-btn--small" onClick={() => copyUrl(item)}>
                    {copied === item.id ? "Copied ✓" : "Copy URL"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

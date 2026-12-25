import { menuConfigSchema, type MenuConfig } from "@voltpath/content-model";
import { useEffect, useState } from "preact/hooks";

import type { MenusResponse } from "../api";
import { apiFetch, errorMessage } from "../api";
import { Notice } from "../components/Notice";

type Section = "primary" | "footer";

export function MenuEditor() {
  const [menus, setMenus] = useState<MenuConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<MenusResponse>("/api/menus")
      .then((data) => {
        if (active) setMenus(data.menus);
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

  function change(section: Section, index: number, key: "label" | "href", value: string) {
    setMenus((current) => {
      if (!current) return current;
      return {
        ...current,
        [section]: current[section].map((item, itemIndex) =>
          itemIndex === index ? { ...item, [key]: value } : item
        )
      };
    });
    setDirty(true);
    setNotice("");
  }

  function add(section: Section) {
    setMenus((current) => {
      if (!current) return current;
      return { ...current, [section]: [...current[section], { label: "New link", href: "/" }] };
    });
    setDirty(true);
    setNotice("");
  }

  function remove(section: Section, index: number) {
    setMenus((current) => {
      if (!current) return current;
      return { ...current, [section]: current[section].filter((_, itemIndex) => itemIndex !== index) };
    });
    setDirty(true);
    setNotice("");
  }

  function move(section: Section, index: number, direction: -1 | 1) {
    setMenus((current) => {
      if (!current) return current;
      const items = [...current[section]];
      const target = index + direction;
      if (target < 0 || target >= items.length) return current;
      const [item] = items.splice(index, 1);
      if (!item) return current;
      items.splice(target, 0, item);
      return { ...current, [section]: items };
    });
    setDirty(true);
    setNotice("");
  }

  async function save() {
    setError("");
    setNotice("");
    const parsed = menuConfigSchema.safeParse(menus);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(
        `${issue?.path.join(".") || "Menus"}: ${issue?.message ?? "Check the links and try again."} Links must be local paths such as /solar/ or https URLs.`
      );
      return;
    }
    setSaving(true);
    try {
      await apiFetch<MenusResponse>("/api/menus", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data)
      });
      setMenus(parsed.data);
      setDirty(false);
      setNotice("Navigation saved. The next public build will use it.");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div class="admin-panel"><div class="empty-state">Loading navigation…</div></div>;

  return (
    <div>
      <div class="page-head">
        <div>
          <p class="admin-eyebrow">Site</p>
          <h1>Navigation</h1>
          <p class="admin-lead">
            Edit the links in the primary header and the footer. Use local paths such as
            <code>/solar/</code> or a full <code>https://</code> URL.
          </p>
        </div>
      </div>
      {error ? <Notice kind="error" title="Navigation not saved">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}
      {!menus ? (
        <div class="admin-panel"><div class="empty-state">Navigation is unavailable.</div></div>
      ) : (
        <>
          {(["primary", "footer"] as const).map((section) => (
            <section class="admin-panel menu-panel" key={section}>
              <div class="panel-head">
                <div>
                  <p class="admin-eyebrow">{section === "primary" ? "Header" : "Footer"}</p>
                  <h2 class="panel-title">{section === "primary" ? "Primary navigation" : "Footer links"}</h2>
                </div>
                <button type="button" class="admin-btn admin-btn--secondary admin-btn--small" onClick={() => add(section)}>
                  + Add link
                </button>
              </div>
              {menus[section].length === 0 ? (
                <div class="empty-state">No links in this menu yet.</div>
              ) : (
                <div class="edit-rows">
                  {menus[section].map((item, index) => (
                    <div class="edit-row" key={`${section}-${index}`}>
                      <label class="editor-field">
                        <span>Label</span>
                        <input
                          class="admin-input"
                          value={item.label}
                          onInput={(event) => change(section, index, "label", event.currentTarget.value)}
                        />
                      </label>
                      <label class="editor-field">
                        <span>Link</span>
                        <input
                          class="admin-input"
                          value={item.href}
                          onInput={(event) => change(section, index, "href", event.currentTarget.value)}
                        />
                      </label>
                      <div class="row-actions">
                        <button type="button" class="icon-button" aria-label={`Move ${item.label} up`} disabled={index === 0} onClick={() => move(section, index, -1)}>↑</button>
                        <button type="button" class="icon-button" aria-label={`Move ${item.label} down`} disabled={index === menus[section].length - 1} onClick={() => move(section, index, 1)}>↓</button>
                        <button type="button" class="icon-button icon-button--danger" aria-label={`Remove ${item.label}`} onClick={() => remove(section, index)}>×</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
          <div class="sticky-save">
            <span>{dirty ? "You have unsaved navigation changes." : "Navigation is up to date."}</span>
            <button type="button" class="admin-btn admin-btn--primary" disabled={!dirty || saving} onClick={save}>
              {saving ? "Saving…" : "Save navigation"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

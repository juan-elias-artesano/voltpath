import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";

import type { Me } from "../api";
import { apiFetch, errorMessage } from "../api";
import { Link } from "./Link";
import { Brand } from "./BrandMark";

const NAV = [
  { section: "Workspace", items: [{ href: "/", label: "Overview", glyph: "◈" }] },
  {
    section: "Content",
    items: [
      { href: "/articles", label: "Articles", glyph: "¶" },
      { href: "/pages", label: "Pages", glyph: "◫" },
      { href: "/media", label: "Media", glyph: "▧" }
    ]
  },
  {
    section: "Site",
    items: [
      { href: "/menus", label: "Navigation", glyph: "☰" },
      { href: "/redirects", label: "Redirects", glyph: "↪" },
      { href: "/settings", label: "Settings", glyph: "⚙" }
    ]
  }
] as const;

interface Props {
  user: Me;
  path: string;
  onSignedOut: () => void;
  children: ComponentChildren;
}

export function AppShell({ user, path, onSignedOut, children }: Props) {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const publicSiteUrl = import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined;

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      onSignedOut();
    } catch (error) {
      setSignOutError(errorMessage(error));
    } finally {
      setSigningOut(false);
    }
  }

  const isActive = (href: string) =>
    href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);

  return (
    <div class="admin-shell">
      <aside class="admin-sidebar">
        <Link href="/" class="sidebar-brand">
          <Brand inverse />
        </Link>
        <nav class="sidebar-nav" aria-label="Admin navigation">
          {NAV.map((group) => (
            <div class="sidebar-group" key={group.section}>
              <p>{group.section}</p>
              <ul>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} class="sidebar-link" current={isActive(item.href)}>
                      <span class="sidebar-glyph" aria-hidden="true">{item.glyph}</span>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div class="sidebar-user">
          <div>
            <span class="sidebar-user__label">Signed in as</span>
            <strong>{user.login}</strong>
          </div>
          <button class="sidebar-signout" type="button" onClick={signOut} disabled={signingOut}>
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
          {signOutError ? <p class="sidebar-error" role="alert">{signOutError}</p> : null}
        </div>
      </aside>
      <div class="admin-main">
        <header class="admin-topbar">
          <span>VoltPath publishing desk</span>
          {publicSiteUrl ? (
            <a href={publicSiteUrl} target="_blank" rel="noreferrer" class="topbar-view-site">
              View site <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <span class="topbar-pre-launch">Public site: awaiting domain</span>
          )}
        </header>
        <main class="admin-content">{children}</main>
      </div>
    </div>
  );
}

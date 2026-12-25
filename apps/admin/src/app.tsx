import { isValidSlug } from "@voltpath/content-model";
import { useEffect, useState } from "preact/hooks";

import type { EntryKind, Me } from "./api";
import { apiFetch } from "./api";
import { AppShell } from "./components/AppShell";
import { Dashboard } from "./pages/Dashboard";
import { EntryEditor } from "./pages/EntryEditor";
import { EntryList } from "./pages/EntryList";
import { Login } from "./pages/Login";
import { MediaLibrary } from "./pages/MediaLibrary";
import { MenuEditor } from "./pages/MenuEditor";
import { NotFound } from "./pages/NotFound";
import { RedirectEditor } from "./pages/RedirectEditor";
import { Settings } from "./pages/Settings";
import { navigate, usePathname } from "./router";

type AuthState = { status: "loading" } | { status: "anon" } | { status: "ready"; user: Me };

function RouteView({ path }: { path: string }) {
  if (path === "/") return <Dashboard />;
  if (path === "/articles") return <EntryList kind="article" />;
  if (path === "/pages") return <EntryList kind="page" />;
  if (path === "/media") return <MediaLibrary />;
  if (path === "/menus") return <MenuEditor />;
  if (path === "/redirects") return <RedirectEditor />;
  if (path === "/settings") return <Settings />;

  const match = /^\/(articles|pages)\/([^/]+)$/.exec(path);
  if (match) {
    const kind: EntryKind = match[1] === "articles" ? "article" : "page";
    const rest = decodeURIComponent(match[2] ?? "");
    if (rest === "new") return <EntryEditor key={`${kind}:new`} kind={kind} />;
    if (isValidSlug(rest)) return <EntryEditor key={`${kind}:${rest}`} kind={kind} id={rest} />;
  }
  return <NotFound />;
}

export function App() {
  const path = usePathname();
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    apiFetch<Me>("/api/auth/me")
      .then((user) => {
        if (active) setAuth({ status: "ready", user });
      })
      .catch(() => {
        if (active) setAuth({ status: "anon" });
      });
    const onUnauthorized = () => {
      setAuth({ status: "anon" });
      if (window.location.pathname !== "/login") navigate("/login", { replace: true });
    };
    window.addEventListener("vp:unauthorized", onUnauthorized);
    return () => {
      active = false;
      window.removeEventListener("vp:unauthorized", onUnauthorized);
    };
  }, []);

  useEffect(() => {
    if (auth.status === "ready" && path === "/login") navigate("/", { replace: true });
    if (auth.status === "anon" && path !== "/login") navigate("/login", { replace: true });
  }, [auth.status, path]);

  if (auth.status === "loading") {
    return <div class="app-loading">Opening the publishing desk…</div>;
  }

  if (auth.status === "anon" || path === "/login") {
    return (
      <Login
        onLoggedIn={(user) => {
          setAuth({ status: "ready", user });
          navigate("/", { replace: true });
        }}
      />
    );
  }

  return (
    <AppShell
      user={auth.user}
      path={path}
      onSignedOut={() => {
        setAuth({ status: "anon" });
        navigate("/login", { replace: true });
      }}
    >
      <RouteView path={path} />
    </AppShell>
  );
}

import type { Health, Me } from "../api";
import { apiFetch, errorMessage } from "../api";
import { useEffect, useState } from "preact/hooks";

import { BrandMark } from "../components/BrandMark";
import { Notice } from "../components/Notice";

interface Props {
  onLoggedIn: (user: Me) => void;
}

export function Login({ onLoggedIn }: Props) {
  const [health, setHealth] = useState<Health | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<Health>("/api/health").then(setHealth).catch(() => setHealth(null));
  }, []);

  async function devLogin() {
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/auth/dev-login", { method: "POST" });
      const user = await apiFetch<Me>("/api/auth/me");
      onLoggedIn(user);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="login-page">
      <div class="login-orbit login-orbit--one" aria-hidden="true"></div>
      <div class="login-orbit login-orbit--two" aria-hidden="true"></div>
      <div class="login-card">
        <div class="login-brand">
          <BrandMark />
          <span>VoltPath</span>
        </div>
        <p class="admin-eyebrow">Private publishing desk</p>
        <h1>Shape the next clear explanation.</h1>
        <p class="login-lead">
          Write, review and publish VoltPath articles and pages. Changes become Git commits;
          the public site stays static and fast.
        </p>
        <a class="admin-btn admin-btn--primary admin-btn--block" href="/api/auth/login">
          Continue with GitHub <span aria-hidden="true">↗</span>
        </a>
        {health?.devAuth ? (
          <button class="admin-btn admin-btn--secondary admin-btn--block" type="button" onClick={devLogin} disabled={busy}>
            {busy ? "Opening local preview…" : "Enter local preview"}
          </button>
        ) : null}
        {error ? (
          <Notice kind="error" title="Could not sign in">
            {error}
          </Notice>
        ) : null}
        <p class="login-foot">
          Owner-only access. The GitHub App and all credentials stay on the server side.
        </p>
      </div>
    </div>
  );
}

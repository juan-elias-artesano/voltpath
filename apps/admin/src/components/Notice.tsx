import type { ComponentChildren } from "preact";

export function Notice({
  kind = "info",
  title,
  children
}: {
  kind?: "info" | "success" | "error" | "warning";
  title?: string;
  children?: ComponentChildren;
}) {
  return (
    <div class={`admin-notice admin-notice--${kind}`} role={kind === "error" ? "alert" : "status"}>
      {title ? <strong>{title}</strong> : null}
      {children ? <div>{children}</div> : null}
    </div>
  );
}

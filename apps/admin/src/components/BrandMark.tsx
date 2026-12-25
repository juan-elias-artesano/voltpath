export function BrandMark() {
  return (
    <span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" focusable="false">
        <rect x="1" y="1" width="34" height="34" rx="9" fill="#082a21" />
        <path d="M20.7 5.8 10.2 19.6h7.2l-1.2 10.6 10.6-15h-7.2l1.1-9.4Z" fill="#d7f36b" />
      </svg>
    </span>
  );
}

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <span class={inverse ? "brand brand--inverse" : "brand"}>
      <BrandMark />
      <span>VoltPath</span>
      <small>Admin</small>
    </span>
  );
}

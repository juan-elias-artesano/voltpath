const header = document.querySelector<HTMLElement>("[data-site-header]");

if (header) {
  let ticking = false;

  const syncHeader = () => {
    header.classList.toggle("is-condensed", window.scrollY > 48);
    ticking = false;
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(syncHeader);
  };

  syncHeader();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pageshow", syncHeader);
  window.addEventListener("resize", onScroll, { passive: true });

  const mobileNav = header.querySelector<HTMLDetailsElement>(".mobile-nav");
  mobileNav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => mobileNav.removeAttribute("open"));
  });
}

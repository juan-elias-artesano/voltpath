/**
 * Loads the hero brand film only where it earns its weight: wider screens where
 * the visitor has not asked for reduced motion. Everywhere else the poster is
 * the complete experience and no video bytes are requested.
 */
const video = document.querySelector<HTMLVideoElement>("video[data-brand-film]");

if (video) {
  const wideScreen = window.matchMedia("(min-width: 760px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let loaded = false;
  let inView = false;

  const ensureSource = () => {
    if (loaded) return;
    const source = video.dataset.src;
    if (!source) return;
    video.src = source;
    loaded = true;
    video.load();
  };

  const sync = () => {
    const allowed = wideScreen.matches && !reducedMotion.matches;
    if (!allowed) {
      video.pause();
      return;
    }

    ensureSource();
    if (inView && !document.hidden) {
      const playback = video.play();
      if (playback) playback.catch(() => {});
    } else {
      video.pause();
    }
  };

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target !== video) continue;
          inView = entry.isIntersecting;
          sync();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(video);
  } else {
    inView = true;
  }

  wideScreen.addEventListener?.("change", sync);
  reducedMotion.addEventListener?.("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
}

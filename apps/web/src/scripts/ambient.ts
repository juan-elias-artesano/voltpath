/**
 * A quiet electric veil: one barely-there filament event every 10.5–18 seconds.
 * The canvas is fixed behind the content, paints only while an event lasts (~1 s)
 * and stays completely clear for reduced motion or hidden tabs.
 */
const canvas = document.getElementById("electric-veil");
const context = canvas instanceof HTMLCanvasElement ? canvas.getContext("2d") : null;

if (canvas instanceof HTMLCanvasElement && context) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let dpr = 1;
  let seed = 0x9e3779b9;
  let strikeTimer = 0;
  let animationFrame = 0;
  let activeStrike: { startedAt: number; duration: number; main: Point[]; branches: Point[][] } | null = null;

  type Point = [number, number];

  const random = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  const clamp = (value: number, minimum: number, maximum: number) =>
    Math.min(maximum, Math.max(minimum, value));

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    const pixelBudget = Math.sqrt(3_000_000 / Math.max(1, width * height));
    dpr = Math.max(0.75, Math.min(window.devicePixelRatio || 1, 1.75, pixelBudget));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!activeStrike) context.clearRect(0, 0, width, height);
  };

  const makePolyline = (
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    segments: number,
    jitter: number
  ): Point[] => {
    const points: Point[] = [];
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    let lateral = 0;
    for (let index = 0; index <= segments; index += 1) {
      const ratio = index / segments;
      const envelope = Math.sin(Math.PI * ratio);
      lateral = lateral * 0.35 + (random() - 0.5) * jitter;
      const offset = index === 0 || index === segments ? 0 : lateral * envelope;
      points.push([startX + dx * ratio + nx * offset, startY + dy * ratio + ny * offset]);
    }
    return points;
  };

  const makeBranch = (points: Point[]): Point[] | null => {
    if (random() > 0.72) return null;
    const from = points[Math.floor(points.length * (0.28 + random() * 0.44))];
    if (!from) return null;
    const angle = (random() - 0.5) * 1.55;
    const length = 55 + random() * 145;
    const endX = from[0] + Math.cos(angle) * length;
    const endY = from[1] + Math.abs(Math.sin(angle)) * length * (random() > 0.35 ? 1 : -1);
    return makePolyline(from[0], from[1], endX, endY, 6, 15);
  };

  const stroke = (
    points: Point[],
    lineWidth: number,
    color: string,
    blur = 0,
    blurColor = "rgba(0, 45, 255, 0.45)"
  ) => {
    context.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.lineWidth = lineWidth;
    context.strokeStyle = color;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.shadowBlur = blur;
    context.shadowColor = blurColor;
    context.stroke();
    context.shadowBlur = 0;
  };

  const draw = (now: number) => {
    if (!activeStrike) {
      animationFrame = 0;
      return;
    }
    const elapsed = now - activeStrike.startedAt;
    const progress = clamp(elapsed / activeStrike.duration, 0, 1);
    context.clearRect(0, 0, width, height);
    if (progress >= 1) {
      activeStrike = null;
      animationFrame = 0;
      return;
    }

    const envelope = Math.pow(Math.sin(Math.PI * progress), 0.8);
    const pulse = 0.78 + 0.22 * Math.sin(progress * Math.PI * 7 + 0.6);

    context.save();
    context.globalCompositeOperation = "lighter";
    stroke(activeStrike.main, 2.4, `rgba(0, 45, 255, ${0.105 * envelope * pulse})`, 18, "rgba(0, 45, 255, 0.35)");
    stroke(activeStrike.main, 0.8, `rgba(250, 252, 255, ${0.6 * envelope * pulse})`);
    for (const branch of activeStrike.branches) {
      stroke(branch, 1, `rgba(62, 98, 255, ${0.095 * envelope * pulse})`, 8, "rgba(0, 45, 255, 0.24)");
      stroke(branch, 0.55, `rgba(255, 248, 226, ${0.42 * envelope * pulse})`);
    }
    context.restore();
    animationFrame = window.requestAnimationFrame(draw);
  };

  const stop = () => {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    activeStrike = null;
    context.clearRect(0, 0, width, height);
  };

  const clearTimer = () => {
    if (strikeTimer) window.clearTimeout(strikeTimer);
    strikeTimer = 0;
  };

  let strikeIndex = 0;
  const trigger = () => {
    if (reducedMotion.matches || document.hidden) return false;
    if (activeStrike) stop();
    strikeIndex += 1;
    seed = (0x9e3779b9 ^ Math.floor(performance.now() * 1000) ^ (strikeIndex * 0x45d9f3b)) >>> 0;
    const side = strikeIndex % 2 === 0 ? 1 : -1;
    const startX = side < 0 ? -14 : width + 14;
    const endX = side < 0 ? width * (0.19 + random() * 0.08) : width * (0.81 - random() * 0.08);
    const startY = height * (0.15 + random() * 0.58);
    const endY = clamp(startY + (random() - 0.5) * height * 0.17, height * 0.08, height * 0.9);
    const main = makePolyline(startX, startY, endX, endY, 15, 22);
    const branches = [makeBranch(main), makeBranch(main), makeBranch(main)].filter(
      (branch): branch is Point[] => branch !== null
    );
    activeStrike = { main, branches, startedAt: performance.now(), duration: 1050 + random() * 280 };
    if (!animationFrame) animationFrame = window.requestAnimationFrame(draw);
    return true;
  };

  const schedule = (delay = 4500 + random() * 3500) => {
    clearTimer();
    if (reducedMotion.matches || document.hidden) return;
    strikeTimer = window.setTimeout(() => {
      if (reducedMotion.matches || document.hidden) return;
      trigger();
      schedule(10_500 + random() * 7_500);
    }, delay);
  };

  const handleMotionChange = () => {
    if (reducedMotion.matches) {
      clearTimer();
      stop();
    } else {
      schedule(4500 + random() * 2500);
    }
  };

  resize();
  schedule();
  window.addEventListener("resize", resize, { passive: true });
  reducedMotion.addEventListener?.("change", handleMotionChange);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimer();
      stop();
    } else if (!reducedMotion.matches) {
      schedule(5200);
    }
  });
}

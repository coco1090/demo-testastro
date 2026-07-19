/**
 * Decorative floating-dust particle field drawn behind the header nav
 * (see src/layouts/Layout.astro, `#header-particles` canvas). Plain 2D
 * canvas rather than three.js on purpose: this runs on every single page,
 * so it needs to stay tiny — the three.js hero animation (seal3d.ts) is
 * reserved for the homepage only, where its bundle cost is paid once.
 *
 * `initHeaderParticles` is idempotent and safe to call again on every Astro
 * view transition: it tears down the previous instance's animation frame,
 * resize observer and listeners before starting a fresh one bound to the
 * new page's canvas element.
 */
let currentDispose: (() => void) | null = null;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
}

function readColor(varName: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return value || fallback;
}

export function initHeaderParticles() {
  currentDispose?.();
  currentDispose = null;

  const canvas = document.querySelector<HTMLCanvasElement>("#header-particles");
  const header = document.querySelector<HTMLElement>("#site-header");
  if (!canvas || !header) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0;
  let height = 0;

  // Backing store sized at devicePixelRatio for crisp dots on HiDPI screens,
  // while the CSS size stays at the header's actual on-screen size; the
  // transform then lets all drawing code below work in plain CSS pixels.
  function resize() {
    const rect = header!.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas!.width = Math.max(1, Math.round(width * dpr));
    canvas!.height = Math.max(1, Math.round(height * dpr));
    canvas!.style.width = `${width}px`;
    canvas!.style.height = `${height}px`;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();

  const accent = readColor("--color-accent", "#7c2434");
  const ink = readColor("--color-ink", "#201d19");

  const COUNT = 22;
  const particles: Particle[] = Array.from({ length: COUNT }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.12,
    vy: (Math.random() - 0.5) * 0.08,
    r: Math.random() * 1.4 + 0.5,
    color: Math.random() > 0.65 ? accent : ink,
    alpha: Math.random() * 0.3 + 0.08,
  }));

  let mouseX = -1000;
  let mouseY = -1000;
  function onPointerMove(e: PointerEvent) {
    const rect = header!.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
  }
  function onPointerLeave() {
    mouseX = -1000;
    mouseY = -1000;
  }
  header.addEventListener("pointermove", onPointerMove);
  header.addEventListener("pointerleave", onPointerLeave);

  function drawFrame() {
    ctx!.clearRect(0, 0, width, height);
    for (const p of particles) {
      ctx!.beginPath();
      ctx!.fillStyle = p.color;
      ctx!.globalAlpha = p.alpha;
      ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx!.fill();
    }
    ctx!.globalAlpha = 1;
  }

  let frameId = 0;
  function step() {
    frameId = requestAnimationFrame(step);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;

      // Gentle repel: nudge particles away from the cursor within a 50px radius.
      const dx = p.x - mouseX;
      const dy = p.y - mouseY;
      const dist = Math.hypot(dx, dy);
      if (dist < 50 && dist > 0.01) {
        p.x += (dx / dist) * 0.5;
        p.y += (dy / dist) * 0.5;
      }

      // Wrap around the edges instead of despawning, so the dot count stays constant.
      if (p.x < -5) p.x = width + 5;
      if (p.x > width + 5) p.x = -5;
      if (p.y < -5) p.y = height + 5;
      if (p.y > height + 5) p.y = -5;
    }
    drawFrame();
  }

  if (reduceMotion) {
    drawFrame();
  } else {
    frameId = requestAnimationFrame(step);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(header);

  currentDispose = () => {
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    header!.removeEventListener("pointermove", onPointerMove);
    header!.removeEventListener("pointerleave", onPointerLeave);
  };
}

export function disposeHeaderParticles() {
  currentDispose?.();
  currentDispose = null;
}

import {
  Color,
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  MeshPhysicalMaterial,
  HemisphereLight,
  DirectionalLight,
  PointLight,
  type Material,
} from "three";

/**
 * The homepage hero's 3D emblem: a scales-of-justice model built entirely
 * from primitive geometries (cylinders/spheres/a torus — no external model
 * file to load), rendered with three.js and lazily imported only on the
 * homepage (see src/pages/index.astro, which dynamic-`import()`s this module
 * on `requestIdleCallback` so its ~500KB bundle never blocks first paint).
 *
 * Progressive enhancement: the page always renders a static SVG version of
 * the same icon first (`#seal-3d-fallback`). `initSeal3D` only swaps in the
 * `<canvas>` after a WebGL context and a first render both succeed — so a
 * browser without WebGL, or a failed context creation, just keeps the SVG.
 *
 * `initSeal3D`/`disposeSeal3D` are called in pairs across Astro view
 * transitions (init on `astro:page-load`, dispose on `astro:before-swap`)
 * so navigating away frees the WebGL context and animation frame instead of
 * leaking one per visit to the homepage.
 */
let currentDispose: (() => void) | null = null;

function readColor(varName: string, fallback: string): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return new Color(value || fallback).getHex();
}

/** Assembles the balance (post, beam, two hanging pans) as a single Group, in local units centered on the origin. */
function buildScales(metalColor: number, darkColor: number): Group {
  const metal = new MeshPhysicalMaterial({
    color: metalColor,
    metalness: 0.75,
    roughness: 0.28,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
  });
  const dark = new MeshPhysicalMaterial({
    color: darkColor,
    metalness: 0.5,
    roughness: 0.4,
    clearcoat: 0.3,
  });

  const scales = new Group();

  // Central post
  const post = new Mesh(new CylinderGeometry(0.035, 0.045, 1.5, 16), metal);
  post.position.y = 0.05;
  scales.add(post);

  // Base foot
  const foot = new Mesh(new CylinderGeometry(0.22, 0.26, 0.08, 24), dark);
  foot.position.y = -0.72;
  scales.add(foot);

  // Top beam
  const beam = new Mesh(new CylinderGeometry(0.03, 0.03, 1.55, 12), metal);
  beam.rotation.z = Math.PI / 2;
  beam.position.y = 0.78;
  scales.add(beam);

  // Small finial on top of the post
  const finial = new Mesh(new SphereGeometry(0.07, 16, 16), metal);
  finial.position.y = 0.82;
  scales.add(finial);

  // Two pans, each on its own pivot so they can sway independently
  const pans: Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new Group();
    pivot.position.set(side * 0.72, 0.78, 0);
    scales.add(pivot);

    const chainMat = metal;
    for (const angle of [-0.35, 0, 0.35]) {
      const chain = new Mesh(new CylinderGeometry(0.012, 0.012, 0.55, 6), chainMat);
      chain.position.set(Math.sin(angle) * 0.15, -0.32, Math.cos(angle) * 0.15 - 0.15);
      chain.rotation.x = angle * 0.6;
      pivot.add(chain);
    }

    const pan = new Mesh(new CylinderGeometry(0.34, 0.3, 0.05, 32), dark);
    pan.position.y = -0.62;
    pivot.add(pan);

    const rim = new Mesh(new TorusGeometry(0.34, 0.02, 8, 32), metal);
    rim.position.y = -0.6;
    rim.rotation.x = Math.PI / 2;
    pivot.add(rim);

    pans.push(pivot);
  }

  scales.userData.pans = pans;
  return scales;
}

export function initSeal3D() {
  currentDispose?.();
  currentDispose = null;

  const container = document.querySelector<HTMLElement>("#seal-3d-container");
  const canvas = document.querySelector<HTMLCanvasElement>("#seal-3d-canvas");
  const fallback = document.querySelector<SVGElement>("#seal-3d-fallback");
  if (!container || !canvas) return;

  // No WebGL support at all: bail out and leave the SVG fallback visible.
  if (!window.WebGLRenderingContext) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const size = container.clientWidth || 256;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return; // context creation failed (e.g. driver blocklist): keep the SVG fallback
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(size, size);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.25, 5.4);

  const world = new Group();
  scene.add(world);

  const accent = readColor("--color-accent", "#7c2434");
  const ink = readColor("--color-ink", "#201d19");

  // Bespoke scales-of-justice emblem, built from primitives (not a stock shape) —
  // no enclosing ring/seal border, the balance floats on its own.
  const scales = buildScales(accent, ink);
  scales.scale.setScalar(1.4);
  world.add(scales);

  scene.add(new HemisphereLight(0xffffff, 0x201d19, 1.0));
  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(2.5, 3.5, 4);
  scene.add(key);
  const rim = new PointLight(accent, 1.2, 12);
  rim.position.set(-3, -1, 2);
  scene.add(rim);

  let targetX = 0;
  let targetY = 0;

  function onPointerMove(e: PointerEvent) {
    const rect = container!.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  }
  container.addEventListener("pointermove", onPointerMove);
  container.addEventListener("pointerleave", () => {
    targetX = 0;
    targetY = 0;
  });

  const pans = scales.userData.pans as Group[];
  const startTime = performance.now();
  const entranceDuration = reduceMotion ? 0 : 900;

  let frameId = 0;
  function animate(now: number) {
    frameId = requestAnimationFrame(animate);
    const elapsed = now - startTime;

    // Idle spin plus a spring-like ease toward the pointer-driven tilt target
    // (the `* 0.05` factor is how much of the remaining distance to close
    // each frame, giving a smooth lag instead of snapping to the cursor).
    world.rotation.y += 0.0035;
    world.rotation.x += (0.15 - targetY * 0.35 - world.rotation.x) * 0.05;
    world.rotation.z += (-targetX * 0.25 - world.rotation.z) * 0.05;
    world.position.y = Math.sin(now * 0.0012) * 0.08;

    // The two pans sway out of phase (note the `+ Math.PI`) so the balance
    // never looks perfectly, mechanically symmetrical.
    pans[0].rotation.z = Math.sin(now * 0.0015) * 0.06;
    pans[1].rotation.z = Math.sin(now * 0.0015 + Math.PI) * 0.06;

    // One-shot entrance: cubic ease-out from scale 0 to 1 over `entranceDuration`.
    if (elapsed < entranceDuration) {
      const t = Math.min(elapsed / entranceDuration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      world.scale.setScalar(eased);
    } else {
      world.scale.setScalar(1);
    }

    renderer.render(scene, camera);
  }

  if (reduceMotion) {
    world.scale.setScalar(1);
    renderer.render(scene, camera);
  } else {
    world.scale.setScalar(0);
    frameId = requestAnimationFrame(animate);
  }

  canvas.classList.remove("hidden");
  fallback?.classList.add("hidden");

  const resizeObserver = new ResizeObserver(() => {
    const newSize = container!.clientWidth || 256;
    renderer.setSize(newSize, newSize);
  });
  resizeObserver.observe(container);

  currentDispose = () => {
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    container.removeEventListener("pointermove", onPointerMove);
    scene.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.geometry.dispose();
        const mat = obj.material as Material | Material[];
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
    });
    renderer.dispose();
  };
}

export function disposeSeal3D() {
  currentDispose?.();
  currentDispose = null;
}

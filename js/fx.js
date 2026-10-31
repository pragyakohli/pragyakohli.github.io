// Shared text + pixel effects.
import { audio } from "./audio.js";
import { RAMP, FONT } from "./ascii.js";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The visitor asked their system for less motion: the big moves (screen slides, the camera dive,
// the pixel wipe, smooth scrolling) become instant. CSS animations are handled in style.css.
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Types text into an element, a few characters per frame, with keyboard ticks.
export async function type(el, text, { speed = 28, sound = true, cursor = false } = {}) {
  el.textContent = "";
  if (cursor) el.classList.add("caret");
  for (let i = 0; i < text.length; i++) {
    el.textContent = text.slice(0, i + 1);
    if (sound && text[i] !== " " && i % 2 === 0) audio.tick();
    await sleep(speed);
  }
}

// Resolves text out of random glyphs.
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>[]_:";
export function scramble(el, text, duration = 900) {
  return new Promise((resolve) => {
    const start = performance.now();
    const frame = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const fixed = Math.floor(p * text.length);
      let out = text.slice(0, fixed);
      for (let i = fixed; i < text.length; i++) out += text[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (Math.random() < 0.3) audio.tick();
      if (p < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

function overlayCanvas(z = 90) {
  const c = document.createElement("canvas");
  const dpr = Math.min(devicePixelRatio, 2);
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  Object.assign(c.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", zIndex: z, pointerEvents: "none" });
  document.body.appendChild(c);
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  return { c, g };
}

function cells(size) {
  const cols = Math.ceil(innerWidth / size);
  const rows = Math.ceil(innerHeight / size);
  const list = [];
  const cx = cols / 2, cy = rows / 2;
  const maxD = Math.hypot(cx, cy);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) list.push({ x, y, d: Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / maxD });
  return list;
}

// Full-screen character dissolve. mode "reveal": starts covered, cells clear from the centre out.
// mode "cover": cells fill in until the screen is solid (then resolves, canvas stays until removed).
export function pixelWipe({ mode = "reveal", color = "#f4f1de", ink = "#6e6f7f", size = 26, duration = 1100 } = {}) {
  const { c, g } = overlayCanvas(95);
  g.font = `${size}px ${FONT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const list = cells(size).map((k) => ({ ...k, t: mode === "reveal" ? k.d * 0.75 + Math.random() * 0.25 : Math.random() * 0.85 }));
  audio.noise(duration / 1000, 0.015);
  return new Promise((resolve) => {
    const start = performance.now();
    const frame = (now) => {
      const p = Math.min(1, (now - start) / duration);
      g.clearRect(0, 0, innerWidth, innerHeight);
      for (const k of list) {
        const on = mode === "reveal" ? p < k.t : p >= k.t;
        if (!on) continue;
        // Each cell holds a character that thins out ( @ # * - . ) as its switch time comes near.
        const edge = Math.min(1, Math.abs(p - k.t) * 5);
        g.fillStyle = color;
        g.fillRect(k.x * size, k.y * size, size + 0.5, size + 0.5);
        const shimmer = edge < 1 && Math.random() < 0.3;
        g.fillStyle = ink;
        g.fillText(RAMP[shimmer ? 1 + ((Math.random() * (RAMP.length - 1)) | 0) : 1 + Math.round(edge * (RAMP.length - 2))], (k.x + 0.5) * size, (k.y + 0.5) * size);
      }
      if (p < 1) requestAnimationFrame(frame);
      else {
        if (mode === "reveal") c.remove();
        resolve(c);
      }
    };
    requestAnimationFrame(frame);
  });
}

// Hover/click sounds for anything with [data-sfx]. Links with [data-say] speak their line when
// clicked (sound ON only), and open their page once the line has been said.
export function wireSfx(root = document) {
  root.querySelectorAll("[data-sfx]").forEach((el) => {
    el.addEventListener("pointerenter", () => audio.hover());
    el.addEventListener("click", () => audio.blip());
  });
  root.querySelectorAll("a[data-say]").forEach((el) => {
    el.addEventListener("click", async (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      // already on that page: stay (reloading would clear a half-filled form)
      if (new URL(el.href).pathname === location.pathname) return e.preventDefault();
      if (!audio.on) return;
      e.preventDefault();
      await audio.say(el.dataset.say);
      location.href = el.href;
    });
  });
}

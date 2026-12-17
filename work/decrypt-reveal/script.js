// Decrypt Reveal: a full-screen hero for a made-up privacy app ("nullkey"), shown as a cipher of green characters on
// black. A lens follows the pointer (a finger on phones, or sweeps by itself) and shows the real page inside it.
// The cipher and the lens: cipher.js. This file only draws the page.
import { createDecryptReveal } from "./cipher.js";

// green on near-black (#050805); contrast: text 17:1, muted 11:1, accent 11:1
const C = { text: "#d7f5df", muted: "#8fd4a5", line: "#2f9e5a", accent: "#4ade80" };
const FONT = '"JetBrains Mono", ui-monospace, monospace';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// the page, laid out for a W x H screen
function paint(ctx, W, H) {
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = ctx.lineCap = "round";
  const wide = W >= 760 && W / H > 1.05;
  const m = clamp(Math.min(W, H) * 0.07, 20, 96); // margin

  // text that shrinks to fit `max` wide
  const text = (str, x, y, size, color, weight = 500, max = Infinity) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const w = ctx.measureText(str).width;
    if (w > max) ctx.font = `${weight} ${(size * max) / w}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    return Math.min(w, max);
  };
  const box = (x, y, w, h, r, color = C.line, lw = 1.6) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  const line = (pts, color = C.line, lw = 1.4) => {
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  // the nav: a mark, the name, three links, a line under it
  const small = clamp(W * 0.012, 13, 18);
  const navY = m + small * 0.4;
  ctx.beginPath();
  const d = small * 0.45;
  ctx.moveTo(m, navY - d), ctx.lineTo(m + d, navY - d * 2), ctx.lineTo(m + d * 2, navY - d), ctx.lineTo(m + d, navY), ctx.closePath();
  ctx.fillStyle = C.accent;
  ctx.fill();
  text("nullkey", m + d * 2 + 10, navY, small, C.text);
  const links = ["How it works", "Security", "Pricing"];
  ctx.font = `400 ${small}px ${FONT}`;
  let lx = W - m;
  for (let k = links.length - 1; k >= 0; k--) {
    lx -= ctx.measureText(links[k]).width;
    text(links[k], lx, navY, small, C.muted, 400);
    lx -= small * 1.8;
  }
  line([[m, navY + small], [W - m, navY + small]]);

  // the left column (on top on tall screens): headline, text, button
  const colW = wide ? W * 0.46 - m : W - 2 * m;
  const big = wide ? clamp(W * 0.068, 40, 120) : clamp(W * 0.12, 36, 88);
  const body = wide ? clamp(W * 0.015, 14, 22) : clamp(W * 0.042, 14, 20);
  let y = wide ? H * 0.3 : navY + small + H * (H < 700 ? 0.1 : 0.12);
  text("Decrypted", m - big * 0.04, y, big, C.text, 500, colW);
  y += big * 1.1;
  text("only for you.", m - big * 0.04, y, big, C.text, 500, colW);
  line([[m, y + big * 0.28], [m + Math.min(colW, big * 4.5), y + big * 0.28]], C.accent, 2);
  y += big * 0.28 + body * 2.4;
  const lines = wide || W > 560 ? ["End-to-end encryption for your files,", "chats and backups. Only your key opens them."] : ["End-to-end encryption for", "your files, chats and backups.", "Only your key opens them."];
  for (const l of lines) (text(l, m, y, body, C.muted, 400, colW), (y += body * 1.6));
  y += body * 0.8;
  const bh = body * 2.8, bw = text("Get your key ->", -1e4, 0, body, C.text) + body * 2.6; // measure first
  box(m, y, bw, bh, 6, C.accent, 2);
  text("Get your key ->", m + body * 1.3, y + bh / 2 + body * 0.36, body, C.text);
  const leftBottom = y + bh;

  // the card: "Threats blocked this week" and a rising chart
  const card = wide
    ? { x: W * 0.55, y: H * 0.22, w: W * 0.45 - m, h: H * 0.36 }
    : { x: m, y: leftBottom + H * 0.06, w: W - 2 * m, h: clamp(H * (H < 700 ? 0.18 : 0.24), 104, 300) };
  box(card.x, card.y, card.w, card.h, 10);
  const pad = clamp(card.w * 0.06, 14, 28);
  text("Threats blocked this week", card.x + pad, card.y + pad + small * 0.7, small, C.text, 500, card.w - 2 * pad - small * 5);
  text("0 leaks", card.x + card.w - pad - small * 4.3, card.y + pad + small * 0.7, small, C.accent);
  const cx0 = card.x + pad, cx1 = card.x + card.w - pad, cy0 = card.y + pad + small * 2.2, cy1 = card.y + card.h - pad;
  line([[cx0, cy1], [cx1, cy1]]);
  const vals = [3, 5, 4, 8, 7, 11];
  const pts = vals.map((v, i) => [cx0 + ((cx1 - cx0) * i) / (vals.length - 1), cy1 - ((v - 2) / 9) * (cy1 - cy0) * 0.92]);
  line(pts, C.accent, 2.6);
  ctx.beginPath();
  ctx.arc(...pts[pts.length - 1], 4.5, 0, 7);
  ctx.fillStyle = C.accent;
  ctx.fill();

  // three feature boxes along the bottom
  const fy = wide ? Math.max(leftBottom, card.y + card.h) + H * 0.08 : card.y + card.h + H * 0.05;
  const gap = clamp(W * 0.02, 10, 32), fw = (W - 2 * m - 2 * gap) / 3, fh = Math.min(H - m - fy, wide ? H * 0.2 : H * 0.17);
  if (fh < 56) return;
  const fs = clamp(fw * 0.1, 11, 18);
  [["Zero-knowledge", "we can't read it"], ["Your keys", "on your device"], ["Audited", "every quarter"]].forEach(([name, sub], k) => {
    const x = m + k * (fw + gap), p = clamp(fw * 0.1, 10, 24);
    box(x, fy, fw, fh, 8);
    const s = fs * 0.7, ix = x + p + s / 2, iy = fy + p + s / 2;
    ctx.beginPath();
    if (k === 0) ctx.arc(ix, iy, s / 2, 0, 7);
    if (k === 1) (ctx.moveTo(ix - s / 2, iy + s / 2), ctx.lineTo(ix, iy - s / 2), ctx.lineTo(ix + s / 2, iy + s / 2), ctx.closePath());
    if (k === 2) ctx.rect(ix - s / 2, iy - s / 2, s, s);
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    text(name, x + p, fy + fh - p - fs * 1.5, fs, C.text, 500, fw - 2 * p);
    text(sub, x + p, fy + fh - p, fs * 0.9, C.muted, 400, fw - 2 * p);
  });
}

const canvas = document.getElementById("reveal");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const start = () => {
  const reveal = createDecryptReveal({ canvas, paint, reduced, smallLens: "preview" in document.documentElement.dataset });
  // the hint goes once the visitor points
  const hint = document.getElementById("hint");
  canvas.addEventListener("pointerdown", () => hint.classList.add("gone"), { once: true });
  canvas.addEventListener("pointermove", (e) => e.pointerType === "mouse" && hint.classList.add("gone"), { once: true });
  // the small card on the work page passes its pointer in (js/work.js)
  addEventListener("message", (e) => e.origin === location.origin && "pointer" in (e.data || {}) && reveal.setPointer(e.data.pointer));
};
// wait for the font, so the cipher is matched to the right letters
document.fonts.load(`500 16px ${FONT}`).then(start, start);

// Decrypt reveal: a page shown as a cipher - a grid of monospace characters, each picked to match the shape of the
// page underneath, quietly mutating - over a faint copy of the page. A soft round lens follows the pointer (or a
// finger, or a slow sweep when nobody is pointing); inside it the real page shows, and round its edge a ring of
// characters flickers, brighter, with a slight colour split.
//
// createDecryptReveal({ canvas, paint, ... }): `paint(ctx, W, H)` draws the real page (in CSS pixels, on a
// transparent background); everything else happens here.

export const CHARSET = ".,:;-_¯~=+*|/\\()[]{}<>!ilI1rtfjcvxzsoaeunmwkhdbpqgyLTJCFEPZSAKXYVUHNMODGQRBW#%&@$0123456789";
const SX = 2, SY = 3; // each cell is read as a 2 x 3 grid of coverage
const FONT = '"JetBrains Mono", ui-monospace, monospace';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const layer = (w = 1, h = 1) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const pick = () => CHARSET[(Math.random() * CHARSET.length) | 0];

// Every character's coverage in a cell of cw x ch, as 2 x 3 values (the densest glyph reads as full).
function glyphVectors(cw, ch) {
  const w = Math.ceil(cw * 4), h = Math.ceil(ch * 4); // drawn big, then read at 2 x 3
  const big = layer(w, h), bg = big.getContext("2d", { willReadFrequently: true });
  const small = layer(SX, SY), sg = small.getContext("2d", { willReadFrequently: true });
  sg.imageSmoothingQuality = "high";
  let max = 0;
  const vecs = [...CHARSET].map((c) => {
    bg.clearRect(0, 0, w, h);
    bg.font = `500 ${ch * 4 * 0.95}px ${FONT}`;
    bg.textAlign = "center";
    bg.textBaseline = "middle";
    bg.fillStyle = "#000";
    bg.fillText(c, w / 2, h / 2);
    sg.clearRect(0, 0, SX, SY);
    sg.drawImage(big, 0, 0, SX, SY);
    const d = sg.getImageData(0, 0, SX, SY).data;
    const v = [];
    for (let k = 0; k < SX * SY; k++) (v.push(d[k * 4 + 3] / 255), (max = Math.max(max, d[k * 4 + 3] / 255)));
    return v;
  });
  return vecs.map((v) => v.map((x) => x / (max || 1)));
}

// nearest(v): the four characters closest in shape to a cell's coverage, cached by shape (each value to a quarter)
function matcher(vecs) {
  const cache = new Map();
  return (v) => {
    const key = v.reduce((k, x) => k * 5 + Math.round(clamp(x, 0, 1) * 4), 0);
    let hit = cache.get(key);
    if (!hit) {
      const q = v.map((x) => Math.round(clamp(x, 0, 1) * 4) / 4);
      const best = vecs.map((gv, i) => [gv.reduce((d, g, k) => d + (g - q[k]) ** 2, 0), i]);
      best.sort((a, b) => a[0] - b[0]);
      hit = best.slice(0, 4).map(([, i]) => CHARSET[i]);
      cache.set(key, hit);
    }
    return hit;
  };
}

// options:
//   canvas   the canvas to draw on; it fills its parent and takes the pointer
//   paint    (ctx, W, H) => draws the real page
//   reduced  true: just the real page, still
//   ring, split   colours of the lens ring and its offset copies
//   ink      cipher colours, faint to bright: a cell takes one by how much of it is filled
//   faint    how much of the real page shows outside the lens
//   smallLens  true: a small lens, for the small card on the work page
export function createDecryptReveal({ canvas, paint, reduced = false, smallLens = false, ring = "#bbf7d0", split = "#2dd4bf", ink = ["#1f6b3a", "#2f9e5a", "#4ade80"], faint = 0.15 }) {
  const g = canvas.getContext("2d");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const real = layer(), lensLayer = layer();
  let W = 0, H = 0, dpr = 1, cw = 7.5, ch = 10, phone = false;
  let cells = []; // { x, y, chars, c, a, color }
  let visible = true, shownAt = 0, lastPaint = 0, lastMutate = 0;
  const lens = { x: -1e4, y: -1e4 };
  let pointer = null, touchUntil = 0, R = 200;
  const t0 = performance.now();

  function layout() {
    const r = canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    if (!W || !H) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    phone = W < 760;
    for (const c of [canvas, real, lensLayer]) ((c.width = Math.round(W * dpr)), (c.height = Math.round(H * dpr)));
    const rg = real.getContext("2d");
    rg.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(rg, W, H);
    // the lens: a quarter of the screen's short side, plus a little (in the small card on the work page: about 40px)
    R = smallLens ? Math.max(32, W * 0.14) : clamp(Math.min(W, H) * 0.25 + 60, 90, 300);
    if (reduced) return void (g.clearRect(0, 0, canvas.width, canvas.height), g.drawImage(real, 0, 0));
    if (lens.x < -1e3) Object.assign(lens, sweep(0));

    // the cipher: about 10px tall cells, 0.75 as wide (11px on phones: fewer of them)
    ch = phone ? 11 : 10;
    cw = ch * 0.75;
    const cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);
    const nearest = matcher(glyphVectors(cw, ch));
    const full = layer(Math.round(cols * cw * 2), Math.round(rows * ch * 2)), fg = full.getContext("2d");
    fg.setTransform(2, 0, 0, 2, 0, 0);
    paint(fg, W, H);
    const small = layer(cols * SX, rows * SY), sg = small.getContext("2d", { willReadFrequently: true });
    sg.imageSmoothingQuality = "high";
    sg.drawImage(full, 0, 0, small.width, small.height);
    const d = sg.getImageData(0, 0, small.width, small.height).data;
    cells = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const v = [];
        let sum = 0;
        for (let sy = 0; sy < SY; sy++)
          for (let sx = 0; sx < SX; sx++) {
            const p = ((j * SY + sy) * small.width + i * SX + sx) * 4, a = d[p + 3] / 255;
            v.push(a);
            sum += a;
          }
        if (sum < 0.15) continue; // nothing here: no character
        // thin strokes cover little of a cell; lift them so they still read as - | / and so on
        const lift = Math.min(3, 0.9 / Math.max(...v));
        const chars = nearest(v.map((x) => Math.min(1, x * lift)));
        cells.push({ x: (i + 0.5) * cw, y: (j + 0.5) * ch, chars, c: chars[(Math.random() * 4) | 0], a: clamp(0.55 + sum / 4, 0.55, 1), color: ink[sum > 2.6 ? 2 : sum > 1.2 ? 1 : 0] });
      }
  }

  // the lens' path when nobody is pointing: a slow loop over the page
  const sweep = (t) => ({ x: W * (0.5 + 0.33 * Math.sin(t * 0.00027)), y: H * (0.5 + 0.3 * Math.sin(t * 0.00041 + 1.1)) });

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden || !W) return;
    if (now - lastPaint < (phone ? 30 : 15)) return; // about 30 fps on phones, up to 60 elsewhere
    const dt = Math.min(100, now - lastPaint);
    lastPaint = now;

    const to = pointer && (finePointer || now < touchUntil) ? pointer : sweep(now - t0);
    const k = 1 - Math.exp(-dt / 200); // eases in about 0.2s
    lens.x += (to.x - lens.x) * k;
    lens.y += (to.y - lens.y) * k;
    const band = smallLens ? Math.max(7, R * 0.16) : Math.max(14, R * 0.14); // the soft edge and the ring
    const fade = ease((now - shownAt) / 800);

    // 1: a faint copy of the real page
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.globalAlpha = faint;
    g.drawImage(real, 0, 0);

    // 2: the cipher outside the lens; a tenth of it changes, six times a second
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = `500 ${ch * 0.95}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const mutate = now - lastMutate > 166;
    if (mutate) lastMutate = now;
    const edge = [];
    for (const c of cells) {
      const d = Math.hypot(c.x - lens.x, c.y - lens.y);
      if (d < R - band) continue; // inside the lens: the real page shows
      if (d < R + band) {
        edge.push(c, 1 - Math.abs(d - R) / band);
        continue;
      }
      if (mutate && Math.random() < 0.1) c.c = c.chars[(Math.random() * c.chars.length) | 0];
      g.globalAlpha = c.a * fade;
      g.fillStyle = c.color;
      g.fillText(c.c, c.x, c.y);
    }

    // 3: the lens: the real page, with a soft edge
    const lg = lensLayer.getContext("2d");
    lg.globalCompositeOperation = "source-over";
    lg.clearRect(0, 0, lensLayer.width, lensLayer.height);
    lg.drawImage(real, 0, 0);
    lg.globalCompositeOperation = "destination-in";
    const grad = lg.createRadialGradient(lens.x * dpr, lens.y * dpr, Math.max(0, R - band) * dpr, lens.x * dpr, lens.y * dpr, R * dpr);
    grad.addColorStop(0, "#000");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    lg.fillStyle = grad;
    lg.fillRect(0, 0, lensLayer.width, lensLayer.height);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(lensLayer, 0, 0);

    // 4: the ring: a full circle of characters on the grid (on the page's cells and on the empty black between
    // them) that reroll fast and glow, with offset copies either side
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const off = phone ? 3 : 6;
    const thin = smallLens ? Math.max(ch * 0.6, band * 0.55) : band * 0.55; // the empty cells only make a thinner ring, so it stays a line
    const i0 = Math.max(0, Math.floor((lens.x - R - thin) / cw)), i1 = Math.min(Math.ceil(W / cw), Math.ceil((lens.x + R + thin) / cw));
    const j0 = Math.max(0, Math.floor((lens.y - R - thin) / ch)), j1 = Math.min(Math.ceil(H / ch), Math.ceil((lens.y + R + thin) / ch));
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const x = (i + 0.5) * cw, y = (j + 0.5) * ch, d = Math.abs(Math.hypot(x - lens.x, y - lens.y) - R);
        if (d < thin) edge.push({ x, y, c: pick() }, 0.6 * (1 - d / thin));
      }
    for (let n = 0; n < edge.length; n += 2) {
      const c = edge[n], w = edge[n + 1];
      if (Math.random() < 0.5) c.c = pick();
      const a = fade * (0.35 + 0.65 * w);
      g.globalAlpha = a * 0.4;
      g.fillStyle = split;
      g.fillText(c.c, c.x - off, c.y);
      g.fillText(c.c, c.x + off, c.y);
      g.globalAlpha = a;
      g.fillStyle = ring;
      g.fillText(c.c, c.x, c.y);
    }
    g.globalAlpha = 1;
  }

  // pointing
  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const point = (e) => {
    pointer = local(e);
    if (e.pointerType !== "mouse") touchUntil = performance.now() + 3000;
  };
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerdown", point);
  canvas.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && (pointer = null));

  new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(canvas);
  let resizeTimer, lastSize = "";
  const relayout = () => {
    const r = canvas.getBoundingClientRect(), key = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (key === lastSize) return;
    lastSize = key;
    layout();
  };
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(relayout, 120);
  }).observe(canvas);

  relayout();
  shownAt = performance.now();
  if (!reduced) requestAnimationFrame(frame);
  // a pointer passed in from outside, in 0..1 of the canvas (the small card on the work page), or null
  const setPointer = (p) => {
    pointer = p && { x: p[0] * W, y: p[1] * H };
  };
  return { relayout, setPointer };
}

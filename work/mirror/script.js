// Mirror: webcam_hero's live camera, seen through frosted glass instead of a pixel grid.
//
// Every animation frame:
//   1. The (mirrored) webcam is drawn small and blurred, then stretched over the screen under a milky
//      haze and an etched grain: that is the frost. A tinier copy is used to measure motion.
//   2. The screen is cut by an uneven grid of double faded lines. The lines bend toward the cursor
//      like a lens, and the whole grid drifts a little against it.
//   3. Grid cells near the cursor, and cells where something moves on camera, clear up and show the
//      sharp camera, like a wiped mirror. When left alone they fog over again, slowly.
//   4. No camera (refused or missing): a slow blue wave, as in webcam_hero, takes its place.

// Where the grid's lines sit, as fractions of the screen. Deliberately uneven.
const COLS = [0.04, 0.11, 0.19, 0.33, 0.38, 0.52, 0.6, 0.73, 0.81, 0.92, 0.97];
const ROWS = [0.07, 0.15, 0.24, 0.42, 0.5, 0.63, 0.71, 0.86, 0.94];
// fewer lines on phones
const COLS_SMALL = [0.06, 0.27, 0.41, 0.68, 0.9];
const ROWS_SMALL = [0.09, 0.22, 0.31, 0.48, 0.66, 0.79, 0.93];

const FROST_SCALE = 14; // motion is measured on the camera shrunk to 1/14 of the screen
const GLASS_SCALE = 4; // the frost is drawn at 1/4 of the screen's size, blurred, then stretched up
const GLASS_BLUR = 9; // px at that size (so about 36px on screen)
const DARKEN = 0.55; // 0-1, how much the clear (wiped) camera is dimmed (webcam_hero uses 0.6)
const FROST_DARKEN = 0.08; // the same for the frosted camera: less, so the glass reads milky
const MILK = 0.42; // white haze over the frost
const GRAIN = 0.22; // strength of the etched texture on the frost
const LENS_RADIUS = 220; // px: how far the cursor's pull on the lines reaches
const LENS_PULL = 0.3; // how strongly the lines are drawn toward the cursor
const CLEAR_RADIUS = 170; // px: how far around the cursor the glass clears
const MOTION_GAIN = 14; // how strongly movement on camera clears the glass
const CLEAR_SPEED = 0.25; // how fast a cell clears (0-1)
const FOG_SPEED = 0.035; // how fast it fogs over again (0-1, smaller = slower)
const PARALLAX = 0.015; // the grid drifts this much against the cursor
const EASE = 0.08;
const DOUBLE_GAP = 4; // px between the two strokes of a line
const SAMPLE = 10; // px between the points of each bent line
const LINE = "240,238,233"; // Cloud Dancer
const ACCENT = "47,107,255"; // the bright cobalt accent

const hero = document.getElementById("hero");
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const loader = document.getElementById("loader");
const small = matchMedia("(max-width: 760px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const preview = document.documentElement.hasAttribute("data-preview"); // the small card: no camera

// Hidden <video> that receives the webcam (never shown on the page).
const video = document.createElement("video");
video.muted = true;
video.playsInline = true;
// The tiny canvas the camera is shrunk onto: the frost, and where motion is measured.
const frost = document.createElement("canvas");
const fctx = frost.getContext("2d", { willReadFrequently: true });
// The frosted layer: the camera small and blurred. Browsers without canvas blur get the tiny one, smoothed.
const glass = document.createElement("canvas");
const gctx = glass.getContext("2d");
const canBlur = "filter" in gctx;
// Etched texture of frosted glass: fine light and dark speckles, tiled over the frost.
const grain = (() => {
  const g = document.createElement("canvas");
  g.width = g.height = 160;
  const c = g.getContext("2d");
  const img = c.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 255 : 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.random() * 255;
  }
  c.putImageData(img, 0, 0);
  return ctx.createPattern(g, "repeat");
})();

let w = 0, h = 0, fw = 0, fh = 0;
let cols = COLS, rows = ROWS;
let edgesX = [], edgesY = []; // cell borders: the grid lines plus the screen edges
let clarity = new Float32Array(0); // per cell: 0 = frosted, 1 = clear
let motion = new Float32Array(0); // per cell: movement on camera this frame
let prevLum = new Float32Array(0); // per frost pixel: brightness last frame
let colOf = new Int16Array(0), rowOf = new Int16Array(0); // frost pixel -> cell column / row
let waveImage = null;
let ready = false;

const target = { x: 0, y: 0, pull: 0 };
const cur = { x: 0, y: 0, pull: 0 };
let lastMove = -Infinity;

function resize() {
  // Hidden (the work page hides its small frames while a work is open): keep the old size, and
  // frame() measures again once it shows.
  if (!hero.clientWidth || !hero.clientHeight) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  w = hero.clientWidth;
  h = hero.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cols = small.matches ? COLS_SMALL : COLS;
  rows = small.matches ? ROWS_SMALL : ROWS;
  edgesX = [0, ...cols, 1];
  edgesY = [0, ...rows, 1];
  clarity = new Float32Array((edgesX.length - 1) * (edgesY.length - 1));
  motion = new Float32Array(clarity.length);

  fw = Math.max(48, Math.round(w / FROST_SCALE));
  fh = Math.max(32, Math.round((fw * h) / w));
  frost.width = fw;
  frost.height = fh;
  glass.width = Math.max(1, Math.round(w / GLASS_SCALE));
  glass.height = Math.max(1, Math.round(h / GLASS_SCALE));
  prevLum = new Float32Array(fw * fh);
  waveImage = fctx.createImageData(fw, fh);
  const cellOf = (frac, edges) => edges.findIndex((e, i) => frac >= e && frac < edges[i + 1]);
  colOf = Int16Array.from({ length: fw }, (_, x) => cellOf((x + 0.5) / fw, edgesX));
  rowOf = Int16Array.from({ length: fh }, (_, y) => cellOf((y + 0.5) / fh, edgesY));

  if (!cur.x && !cur.y) {
    cur.x = target.x = w / 2;
    cur.y = target.y = h / 2;
  }
}

// ---------- the camera ----------

// Draws the webcam mirrored and cropped to fill a dw x dh area (like CSS object-fit: cover).
// `pad` draws it that much bigger on every side, so a blur has no dark rim at the edges.
function drawCamera(c, dw, dh, pad = 0) {
  const vw = video.videoWidth, vh = video.videoHeight;
  const s = Math.max(dw / vw, dh / vh);
  const sw = dw / s, sh = dh / s;
  c.save();
  c.translate(dw, 0);
  c.scale(-1, 1);
  c.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, -pad, -pad, dw + pad * 2, dh + pad * 2);
  c.restore();
}

// The frosted layer, drawn into `glass`.
function drawGlass(live) {
  const gw = glass.width, gh = glass.height, pad = GLASS_BLUR * 2;
  gctx.imageSmoothingEnabled = true;
  gctx.imageSmoothingQuality = "high";
  gctx.filter = canBlur ? `blur(${GLASS_BLUR}px)` : "none";
  if (live && canBlur) drawCamera(gctx, gw, gh, pad);
  else gctx.drawImage(frost, -pad, -pad, gw + pad * 2, gh + pad * 2);
  gctx.filter = "none";
}

// No camera: webcam_hero's three slow crossing waves, in blue.
function drawWaves(t) {
  const d = waveImage.data;
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++) {
      const v = (Math.sin(x * 0.22 + t * 0.9) + Math.sin(y * 0.3 - t * 0.7) + Math.sin((x + y) * 0.15 + t * 0.5) + 3) / 6;
      const i = (y * fw + x) * 4;
      d[i] = 14 + v * 46;
      d[i + 1] = 40 + v * 90;
      d[i + 2] = 120 + v * 135;
      d[i + 3] = 255;
    }
  fctx.putImageData(waveImage, 0, 0);
}

// How much each cell changed since the last frame (brightness difference, strongest pixel wins).
function measureMotion() {
  const d = fctx.getImageData(0, 0, fw, fh).data;
  const nc = edgesX.length - 1;
  motion.fill(0);
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++) {
      const p = y * fw + x;
      const lum = (0.299 * d[p * 4] + 0.587 * d[p * 4 + 1] + 0.114 * d[p * 4 + 2]) / 255;
      const m = Math.abs(lum - prevLum[p]);
      prevLum[p] = lum;
      const c = rowOf[y] * nc + colOf[x];
      if (m > motion[c]) motion[c] = m;
    }
}

// ---------- the grid ----------

// The lens: a point is pulled toward the cursor, strongest right under it, fading out smoothly.
function warp(x, y, ox, oy) {
  x += ox;
  y += oy;
  const dx = cur.x - x, dy = cur.y - y;
  const pull = reduced.matches ? 0 : LENS_PULL;
  const f = Math.exp(-(dx * dx + dy * dy) / (2 * LENS_RADIUS * LENS_RADIUS)) * cur.pull * pull;
  return [x + dx * f, y + dy * f];
}

// Traces a cell's outline, its edges bent the same way as the lines.
function cellPath(ci, ri, ox, oy) {
  // the outer cells reach past the screen so the parallax never shows a gap
  const x0 = ci === 0 ? -40 : edgesX[ci] * w, x1 = ci === edgesX.length - 2 ? w + 40 : edgesX[ci + 1] * w;
  const y0 = ri === 0 ? -40 : edgesY[ri] * h, y1 = ri === edgesY.length - 2 ? h + 40 : edgesY[ri + 1] * h;
  const pts = [];
  for (let x = x0; x < x1; x += SAMPLE) pts.push([x, y0]);
  for (let y = y0; y < y1; y += SAMPLE) pts.push([x1, y]);
  for (let x = x1; x > x0; x -= SAMPLE) pts.push([x, y1]);
  for (let y = y1; y > y0; y -= SAMPLE) pts.push([x0, y]);
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const [wx, wy] = warp(x, y, ox, oy);
    i ? ctx.lineTo(wx, wy) : ctx.moveTo(wx, wy);
  });
  ctx.closePath();
}

// A stroke that fades to nothing at both ends of the screen.
function fade(vertical, alpha) {
  const g = vertical ? ctx.createLinearGradient(0, 0, 0, h) : ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, `rgba(${LINE},0)`);
  g.addColorStop(0.18, `rgba(${LINE},${alpha})`);
  g.addColorStop(0.82, `rgba(${LINE},${alpha})`);
  g.addColorStop(1, `rgba(${LINE},0)`);
  return g;
}

function strokeLine(vertical, pos, ox, oy) {
  ctx.beginPath();
  const len = vertical ? h : w;
  for (let t = -SAMPLE; t <= len + SAMPLE; t += SAMPLE) {
    const [x, y] = vertical ? warp(pos, t, ox, oy) : warp(t, pos, ox, oy);
    t === -SAMPLE ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// ---------- every frame ----------

function frame(now) {
  requestAnimationFrame(frame);
  // size changed without a resize event (e.g. the frame was hidden and shown again): measure again
  if (hero.clientWidth !== w || hero.clientHeight !== h) resize();
  if (!w || !h) return;
  const t = now / 1000;

  // nobody pointing for a while: the lens wanders on its own
  if (now - lastMove > 2500 && !reduced.matches) {
    target.x = w * (0.5 + 0.32 * Math.sin(t * 0.31));
    target.y = h * (0.5 + 0.26 * Math.sin(t * 0.43 + 1));
    target.pull = 0.7;
  }
  cur.x += (target.x - cur.x) * EASE;
  cur.y += (target.y - cur.y) * EASE;
  cur.pull += (target.pull - cur.pull) * EASE;

  // 1. the camera, small: the frost, and the motion
  const live = ready && video.readyState >= 2;
  if (live) {
    drawCamera(fctx, fw, fh);
    measureMotion();
  } else {
    drawWaves(t);
    motion.fill(0);
  }

  // 2. frosted glass: the blurred camera, dimmed a little, under a milky haze, light falling in
  //    from the top, an etched grain, and a soft glow where the cursor is
  drawGlass(live);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(glass, 0, 0, w, h);
  ctx.fillStyle = `rgba(3,3,3,${live ? FROST_DARKEN : 0.1})`;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = `rgba(${LINE},${MILK})`;
  ctx.fillRect(0, 0, w, h);
  const light = ctx.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, `rgba(${LINE},0.14)`);
  light.addColorStop(0.6, `rgba(${LINE},0)`);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = GRAIN;
  ctx.fillStyle = grain;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(cur.x, cur.y, 0, cur.x, cur.y, 280);
  glow.addColorStop(0, `rgba(${LINE},${0.07 * cur.pull})`);
  glow.addColorStop(1, `rgba(${LINE},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 3. clear cells: the sharp camera, cut to the shape of each cell
  const ox = reduced.matches ? 0 : -(cur.x - w / 2) * PARALLAX;
  const oy = reduced.matches ? 0 : -(cur.y - h / 2) * PARALLAX;
  const nc = edgesX.length - 1;
  for (let i = 0; i < clarity.length; i++) {
    const ci = i % nc, ri = Math.floor(i / nc);
    const cx = ((edgesX[ci] + edgesX[ci + 1]) / 2) * w + ox;
    const cy = ((edgesY[ri] + edgesY[ri + 1]) / 2) * h + oy;
    const d2 = (cx - cur.x) ** 2 + (cy - cur.y) ** 2;
    const near = Math.exp(-d2 / (2 * CLEAR_RADIUS * CLEAR_RADIUS)) * cur.pull;
    const moved = Math.min(1, Math.max(0, motion[i] - 0.02) * MOTION_GAIN);
    const goal = Math.max(near, moved);
    clarity[i] += (goal - clarity[i]) * (goal > clarity[i] ? CLEAR_SPEED : FOG_SPEED);
    if (clarity[i] < 0.02) continue;
    ctx.save();
    cellPath(ci, ri, ox, oy);
    ctx.clip();
    ctx.globalAlpha = clarity[i];
    if (live) drawCamera(ctx, w, h);
    else {
      ctx.imageSmoothingEnabled = false; // no camera: a clear cell shows the wave as crisp pixels
      ctx.drawImage(frost, 0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
    }
    // wiped glass shows the camera darker and sharper than the milky frost around it,
    // with a faint accent tint
    ctx.fillStyle = `rgba(3,3,3,${live ? DARKEN : 0.15})`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(${ACCENT},0.08)`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 4. the grid: every line is two strokes, a full one and a fainter one beside it
  ctx.lineWidth = 1;
  [[0, 0.32], [DOUBLE_GAP, 0.13]].forEach(([gap, alpha]) => {
    ctx.strokeStyle = fade(true, alpha);
    cols.forEach((c) => strokeLine(true, c * w + gap, ox, oy));
    ctx.strokeStyle = fade(false, alpha);
    rows.forEach((r) => strokeLine(false, r * h + gap, ox, oy));
  });
}

// ---------- input ----------

hero.addEventListener("pointermove", (e) => {
  const r = hero.getBoundingClientRect();
  target.x = e.clientX - r.left;
  target.y = e.clientY - r.top;
  target.pull = 1;
  lastMove = performance.now();
});
hero.addEventListener("pointerleave", () => {
  target.pull = 0;
  lastMove = performance.now();
});
addEventListener("resize", resize);
// On the work page's small card the frame can't be pointed at, so the work page passes the pointer in
// (as fractions of the card; null when it leaves) - see js/work.js.
addEventListener("message", (e) => {
  if (e.origin !== location.origin || !e.data || !("pointer" in e.data)) return;
  if (e.data.pointer) {
    target.x = e.data.pointer[0] * w;
    target.y = e.data.pointer[1] * h;
    target.pull = 1;
  } else target.pull = 0;
  lastMove = performance.now();
});

// Ask for the camera (needs HTTPS or localhost, and the visitor's permission).
(async () => {
  if (preview) return; // the card shows the blue wave; the camera waits until the work is opened
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access needs HTTPS or localhost.");
    // Already allowed ("always allow" in the browser): skip the "allow camera" screen and go straight in.
    // Already blocked: don't ask again, show the wave.
    const state = await navigator.permissions?.query({ name: "camera" }).then((r) => r.state, () => "prompt");
    if (state === "granted") loader.classList.add("done");
    if (state === "denied") throw new Error("Camera access is blocked for this site.");
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = stream;
    await video.play();
    ready = true;
    addEventListener("pagehide", () => stream.getTracks().forEach((tr) => tr.stop()));
  } catch (err) {
    console.error("Webcam error:", err); // the blue wave shows instead
    // the words say "that's you behind the glass", so swap in the lines written for no camera
    document.querySelectorAll("[data-nocam]").forEach((el) => (el.innerHTML = el.dataset.nocam));
  }
  loader.classList.add("done");
})();

// ---------- two scrolls ----------
// 0 = first screen (headline), 1 = second screen (text + buttons). The hero stays pinned meanwhile.
const scroller = document.getElementById("scroller");
const slide1 = document.getElementById("slide1");
const slide2 = document.getElementById("slide2");
const cue = document.getElementById("cue");
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => v * v * (3 - 2 * v);

function onScroll() {
  const range = scroller.offsetHeight - innerHeight;
  const p = range > 0 ? clamp01(-scroller.getBoundingClientRect().top / range) : 0;
  const out = smooth(clamp01((p - 0.1) / 0.4)); // the headline shrinks, rises and fades
  const into = smooth(clamp01((p - 0.5) / 0.4)); // then the text and buttons rise in
  slide1.style.opacity = 1 - out;
  slide1.style.transform = `translateY(${-40 * out}px) scale(${1 - 0.05 * out})`;
  slide2.style.opacity = into;
  slide2.style.transform = `translateY(${30 * (1 - into)}px)`;
  slide1.classList.toggle("on", out < 0.5);
  slide2.classList.toggle("on", into > 0.5);
  cue.style.opacity = 1 - clamp01(p / 0.2);
}
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", onScroll);

resize();
onScroll();
requestAnimationFrame(frame);

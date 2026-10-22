// Number walker: a fintech hero. The words sit on the left; on the right, the picture num.png (a commuter made entirely
// of digits, a few of them lime green, trailing numbers behind her) on the page's matching white. It comes alive:
// digits keep breaking off her back and drifting away on thin horizontal data trails, now and then a thin band of
// her slips sideways and settles back into place, as if she were being rebuilt from numbers, and she bobs gently in
// step.

const BG = "#fdfdfd"; // the picture's own background, so its edges never show
const INK = "#0b0b0c", LIME = "#b026ff"; // the picture's ink and its neon purple (still called LIME: it used to be lime)
// the part of num.png to show: the figure with all its trails, or (narrow screens) mostly the figure, so it's bigger
const WIDE = { x: 60, y: 20, w: 1200, h: 990 }, NARROW = { x: 330, y: 20, w: 930, h: 990 };
let SRC = WIDE;
// where the figure's back is, for each of 60 bands from the top (share of WIDE's width); measured from num.png
const BACK = [null, 0.658, 0.64, 0.628, 0.622, 0.62, 0.618, 0.605, 0.589, 0.572, 0.584, 0.583, 0.556, 0.581, 0.581,
  0.535, 0.526, 0.504, 0.515, 0.507, 0.49, 0.483, 0.481, 0.472, 0.472, 0.472, 0.462, 0.477, 0.498, 0.517, 0.6, 0.599,
  0.59, 0.587, 0.587, 0.554, 0.568, 0.557, 0.537, 0.522, 0.51, 0.506, 0.492, 0.494, 0.488, 0.472, 0.432, 0.437, 0.427,
  0.405, 0.408, 0.39, 0.394, 0.388, 0.386, 0.4, 0.427, 0.452, 0.446, null];

const canvas = document.getElementById("walker");
const ctx = canvas.getContext("2d");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const preview = document.documentElement.hasAttribute("data-preview");
const img = new Image();
img.src = "num-purple.png"; // num.png with its lime digits turned neon purple

let W = 0, H = 0, fig = { x: 0, y: 0, w: 0, h: 0 }, cell = 8, text = null;
let free = [], slips = [], nextSlip = 0.4, clock = 0;
const rand = Math.random;

function build() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = canvas.clientWidth; // the first screen (the page scrolls on to the services below)
  H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingQuality = "high";
  const side = W >= 900 && !preview; // wide screens: words left, picture right
  SRC = side || preview ? WIDE : NARROW;
  text = null;
  if (!side) document.querySelector(".hero").style.paddingLeft = "";
  const aspect = SRC.w / SRC.h;
  if (preview) {
    const h = Math.min(H * 0.92, (W * 0.96) / aspect);
    fig = { w: h * aspect, h, x: (W - h * aspect) / 2, y: (H - h) / 2 };
  } else if (side) {
    // right of the words, as big as fits, middle of the height. She starts close to the words: the left of the picture
    // is only her faint trail of numbers, so it may run back under them
    // the words and her are centred on the screen together, as one group
    const h = Math.min(H * 0.88, (W * 0.64) / aspect), w = h * aspect;
    const hero = document.querySelector(".hero"), copy = document.querySelector(".copy");
    const left = Math.max(16, (W - (copy.offsetWidth + w * 0.76)) / 2);
    hero.style.paddingLeft = left + "px";
    fig = { w, h, x: left + copy.offsetWidth - w * 0.24, y: (H - h) / 2 };
    const r = copy.getBoundingClientRect(), sy = -canvas.getBoundingClientRect().top; // canvas coordinates
    text = { l: r.left - 16, r: r.right + 16, t: r.top + sy - 16, b: r.bottom + sy + 16 };
  } else {
    // phones and tablets upright: under the words, centred, always whole
    const copy = document.querySelector(".copy");
    const top = copy ? copy.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + Math.max(8, H * 0.02) : H * 0.04;
    const h = Math.max(120, Math.min(H - top - H * 0.02, (W * 0.96) / aspect));
    fig = { w: h * aspect, h, x: (W - h * aspect) / 2, y: H - h - H * 0.02 };
  }
  cell = fig.h / 90;
}

// a digit breaking off the figure's back (in band k), drifting left and fading, often with a thin trail
function breakAway(k) {
  if (free.length > 160 || BACK[k] == null) return;
  free.push({
    x: fig.x + ((WIDE.x + BACK[k] * WIDE.w - SRC.x) / SRC.w) * fig.w + (rand() - 0.3) * cell * 3,
    y: fig.y + ((k + rand()) / BACK.length) * fig.h,
    vx: -(20 + rand() * 80) * (fig.h / 600), life: 1, fade: 0.25 + rand() * 0.4, d: String(Math.floor(rand() * 10)),
    lime: rand() < 0.08, small: rand() < 0.5, trail: rand() < 0.45 ? (4 + rand() * 16) * cell : 0,
  });
}

function update(dt) {
  clock += dt;
  // a steady trickle of digits off the back
  for (let n = Math.floor(dt * 16 + rand()); n > 0; n--) breakAway(1 + Math.floor(rand() * (BACK.length - 2)));
  for (const p of free) {
    p.x += p.vx * dt;
    p.vx *= Math.exp(-dt * 0.5);
    p.life -= p.fade * dt;
  }
  free = free.filter((p) => p.life > 0 && p.x > fig.x - fig.w * 0.1 && p.x > -40);
  // now and then a thin band slips sideways, shedding digits, and eases back into place
  nextSlip -= dt;
  if (nextSlip < 0) {
    nextSlip = 0.35 + rand() * 0.6;
    const at = 0.05 + rand() * 0.88, size = 0.008 + rand() * 0.025;
    slips.push({ at, size, dx: -(0.015 + rand() * 0.05) * fig.w });
    const k = Math.floor(at * BACK.length);
    for (let n = 0; n < 6; n++) breakAway(Math.min(BACK.length - 2, k + Math.floor(rand() * 2)));
  }
  for (const s of slips) s.dx *= Math.exp(-dt * 3.5);
  slips = slips.filter((s) => Math.abs(s.dx) > 0.4);
}

// loose digits drifting under the words fade right back, so the words stay clean
const underText = (x, y) => text && x > text.l && x < text.r && y > text.t && y < text.b;

function draw() {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (!img.complete || !img.naturalWidth) return;
  const bob = reduced ? 0 : -Math.abs(Math.sin(clock * 2.6)) * fig.h * 0.006; // in step
  const { x, w, h } = fig, y = fig.y + bob;
  ctx.globalAlpha = 1;
  ctx.drawImage(img, SRC.x, SRC.y, SRC.w, SRC.h, x, y, w, h);
  // the slipped bands: blank where they were, drawn where they've slid to
  for (const s of slips) {
    const sy = y + s.at * h, sh = s.size * h;
    ctx.fillStyle = BG;
    ctx.fillRect(x, sy, w, sh);
    ctx.drawImage(img, SRC.x, SRC.y + s.at * SRC.h, SRC.w, s.size * SRC.h, x + s.dx, sy, w, sh);
  }
  // the picture's edges fade into the page, so no box shows round it
  const e = Math.min(w, h) * 0.08;
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [x, 0, x + e, 0, x - 1, y - 2, e + 1, h + 4], [x + w, 0, x + w - e, 0, x + w - e, y - 2, e + 1, h + 4],
    [0, y, 0, y + e, x - 1, y - 1, w + 2, e + 1], [0, y + h, 0, y + h - e, x - 1, y + h - e, w + 2, e + 2],
  ]) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, BG);
    g.addColorStop(1, "rgba(253, 253, 253, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  }
  // the trails, then the digits that broke away
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.75;
  for (const p of free) {
    if (!p.trail) continue;
    ctx.globalAlpha = p.life * 0.22 * (underText(p.x, p.y) ? 0.15 : 1);
    ctx.beginPath();
    ctx.moveTo(p.x - cell * 0.9, p.y + bob);
    ctx.lineTo(p.x - cell * 0.9 - p.trail * (1.2 - p.life * 0.4), p.y + bob);
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const small of [false, true]) {
    ctx.font = `500 ${cell * (small ? 0.85 : 1.25)}px "JetBrains Mono", monospace`;
    for (const p of free) {
      if (p.small !== small) continue;
      ctx.globalAlpha = Math.min(1, p.life * 1.4) * 0.85 * (underText(p.x, p.y) ? 0.15 : 1);
      ctx.fillStyle = p.lime ? LIME : INK;
      ctx.fillText(p.d, p.x, p.y + bob);
    }
  }
  ctx.globalAlpha = 1;
}

// it only animates while the first screen shows: not once the services have slid up over it
let then = performance.now();
const sheet = document.querySelector(".sheet");
const visible = () => !sheet || sheet.getBoundingClientRect().top > 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - then) / 1000);
  then = now;
  if (!visible()) return;
  update(dt);
  draw();
}

// phones resize the window as the address bar slides away while scrolling; only rebuild when the width changes
let lastW = innerWidth;
addEventListener("resize", () => { if (innerWidth === lastW && W) return; lastW = innerWidth; build(); draw(); });
build();
img.onload = () => { build(); draw(); };
if (document.fonts) document.fonts.ready.then(() => { build(); draw(); }); // the words' height settles once fonts load
if (reduced) draw();
else requestAnimationFrame(frame);

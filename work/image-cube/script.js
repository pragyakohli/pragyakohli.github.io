// Image Cube: two sections joined by one scroll.
//
// 1. A split hero. The blue-marble Rubik's-style cube floats, slowly tumbles on all three axes (x, y, z) and
//    solves itself: it starts scrambled (four moves), makes one solving move at a time with a rest between,
//    rests once solved, quickly scrambles itself again and starts over.
// 2. Scrolling down, the hero's words fade, the cube glides to the centre and its 26 pieces fly apart and
//    settle around the screen as floating background cubes, and the next section's words come up over them.
//    Scrolling back up puts it together again.
// On the work page's small card (?preview) only the cube shows.
//
// The cube is 26 blocks in CSS 3D. Each block remembers where it is and how it's turned; a move turns
// the nine blocks of one layer a quarter turn around the cube's centre.

const GAP = 0.03; // space between the blocks, as a share of one block (a hairline, like a real cube)
// the cube holds still at this angle: tipped onto an edge, seen from above, showing three sides
const VIEW = { z: -14, x: -30, y: -40 }; // degrees
const SPIN = { x: 9, y: 14, z: 6 }; // degrees per second it turns around each axis (a slow tumble)
const FLOAT = 10; // px it floats up and down
const HOLD = 2.2; // seconds it rests between moves
const MOVE = 1.3; // seconds one solving move takes
const SOLVED = 3; // seconds it rests once solved
const RESCRAMBLE = 0.45; // seconds per move when it scrambles itself again (quick)

const PIECE_SPIN = 12; // degrees per second each scattered piece turns
const PIECE_FLOAT = 12; // px each scattered piece floats up and down
const DIM = 0.45; // how much the scattered pieces fade back, so the next section's words read over them

const preview = document.documentElement.hasAttribute("data-preview");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cube = document.getElementById("cube");
const scroller = document.getElementById("scroller");
const slot = document.getElementById("slot");
const shadow = document.getElementById("shadow");
const hero = document.getElementById("hero");
const next = document.getElementById("next");

// ---------- a little 3D maths (axes 0, 1, 2 = x, y, z; y points down, as in CSS) ----------
const I = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const apply = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// the same turns as CSS rotateX / rotateY / rotateZ
function rot(axis, a) {
  const c = Math.cos(a), s = Math.sin(a);
  if (axis === 0) return [[1, 0, 0], [0, c, -s], [0, s, c]];
  if (axis === 1) return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}
const deg = Math.PI / 180;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, k) => a + (b - a) * k;
// turning matrices into quaternions and back, so a piece can turn smoothly from one way round to another
function toQuat(m) {
  const t = m[0][0] + m[1][1] + m[2][2];
  let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [0.25 * s, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s]; }
  else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; q = [(m[2][1] - m[1][2]) / s, 0.25 * s, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s]; }
  else if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; q = [(m[0][2] - m[2][0]) / s, (m[0][1] + m[1][0]) / s, 0.25 * s, (m[1][2] + m[2][1]) / s]; }
  else { const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; q = [(m[1][0] - m[0][1]) / s, (m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, 0.25 * s]; }
  return q;
}
function fromQuat([w, x, y, z]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
}
function slerp(A, B, k) {
  if (k <= 0) return A;
  if (k >= 1) return B;
  const a = toQuat(A), b = toQuat(B);
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b.forEach((v, i) => (b[i] = -v)); d = -d; }
  if (d > 0.9995) return fromQuat(a.map((v, i) => lerp(v, b[i], k)).map((v, _, q) => v / Math.hypot(...q)));
  const th = Math.acos(d), s = Math.sin(th);
  return fromQuat(a.map((v, i) => (Math.sin((1 - k) * th) * v + Math.sin(k * th) * b[i]) / s));
}
const matrix3d = (R, p) =>
  `matrix3d(${R[0][0]},${R[1][0]},${R[2][0]},0,${R[0][1]},${R[1][1]},${R[2][1]},0,${R[0][2]},${R[1][2]},${R[2][2]},0,${p[0].toFixed(2)},${p[1].toFixed(2)},${p[2].toFixed(2)},1)`;
const ease = (v) => v * v * (3 - 2 * v);

// ---------- build the blocks ----------
// Each side of the solved cube is one dark blue marble with gold veins, drawn as an SVG and spread over its
// nine stickers (each shows its ninth). Every side has its own tone and its own veins, so you can see it
// come together as it solves.
function marble(seed, base, deep, veins) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
    <defs>
      <radialGradient id="g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="${deep}"/></radialGradient>
      <filter id="cloud"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="${seed}"/>
        <feColorMatrix values="0 0 0 0 0.75  0 0 0 0 0.85  0 0 0 0 1  0 0 0 0.55 -0.18"/></filter>
      <filter id="wobble"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${seed + 7}"/>
        <feDisplacementMap in="SourceGraphic" scale="14"/></filter>
    </defs>
    <rect width="300" height="300" fill="url(#g)"/>
    <rect width="300" height="300" filter="url(#cloud)"/>
    <g filter="url(#wobble)" fill="none" stroke="#f0c66e" stroke-linecap="round">${veins}</g>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
// gold veins: a few long cracks with thin branches, different for each side
const v = (d, w = 1.6, o = 0.9) => `<path d="${d}" stroke-width="${w * 1.8}" opacity="${Math.min(1, o + 0.1)}"/>`;
const MARBLES = [
  marble(3, "#2d6a96", "#0b2236", v("M-10 80 C 60 60 110 140 170 120 S 260 60 310 90", 2.2) + v("M120 130 C 140 190 120 240 160 310", 1.2) + v("M30 230 C 90 210 150 250 220 220", 0.9, 0.7)),
  marble(11, "#2a5d8f", "#0a1d33", v("M40 -10 C 70 80 30 150 90 220 S 140 300 130 310", 2) + v("M90 220 C 160 200 230 230 310 180", 1.3) + v("M200 20 C 220 70 260 90 310 80", 0.9, 0.7)),
  marble(19, "#1f6d8c", "#08222e", v("M-10 200 C 70 180 120 90 200 110 S 280 170 310 140", 2.2) + v("M150 100 C 160 50 200 30 230 -10", 1.1) + v("M40 40 C 80 70 60 120 100 150", 0.9, 0.7)),
  marble(27, "#3a5d9a", "#101b3a", v("M310 60 C 230 90 200 40 140 80 S 60 200 -10 190", 2) + v("M140 80 C 130 150 180 210 170 310", 1.2) + v("M230 230 C 260 250 280 280 310 270", 0.9, 0.7)),
  marble(35, "#25718f", "#0a2430", v("M-10 140 C 80 120 100 40 180 60 S 250 160 310 150", 2.1) + v("M100 80 C 70 150 120 230 80 310", 1.2) + v("M210 190 C 240 230 290 220 310 250", 0.9, 0.7)),
  marble(43, "#34558c", "#0c1630", v("M60 310 C 90 220 40 160 120 110 S 230 70 300 -10", 2.2) + v("M120 110 C 190 140 230 120 310 170", 1.1) + v("M10 30 C 50 50 70 30 100 60", 0.9, 0.7)),
];

// The six sides of a block: how CSS places it, which way it faces, its own left-right / top-bottom
// directions (so a sticker shows its ninth of the marble the right way round), and its marble.
const FACES = [
  { css: "translateZ(var(--h))", n: [0, 0, 1], ux: [1, 0, 0], uy: [0, 1, 0], marble: MARBLES[0] }, // front
  { css: "rotateY(90deg) translateZ(var(--h))", n: [1, 0, 0], ux: [0, 0, -1], uy: [0, 1, 0], marble: MARBLES[1] }, // right
  { css: "rotateY(180deg) translateZ(var(--h))", n: [0, 0, -1], ux: [-1, 0, 0], uy: [0, 1, 0], marble: MARBLES[2] }, // back
  { css: "rotateY(-90deg) translateZ(var(--h))", n: [-1, 0, 0], ux: [0, 0, 1], uy: [0, 1, 0], marble: MARBLES[3] }, // left
  { css: "rotateX(90deg) translateZ(var(--h))", n: [0, -1, 0], ux: [1, 0, 0], uy: [0, 0, 1], marble: MARBLES[4] }, // top
  { css: "rotateX(-90deg) translateZ(var(--h))", n: [0, 1, 0], ux: [1, 0, 0], uy: [0, 0, -1], marble: MARBLES[5] }, // bottom
];

const cubies = [];
for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++)
    for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue; // the middle one is never seen
      const home = [x, y, z];
      const el = document.createElement("div");
      el.className = "cubie";
      for (const f of FACES) {
        const face = document.createElement("div");
        face.className = "face";
        face.style.transform = f.css;
        // outer sides get a rounded sticker of their marble; inner sides are plain black plastic
        if (dot(home, f.n) === 1) {
          const sticker = document.createElement("span");
          sticker.className = "sticker";
          sticker.style.backgroundImage = f.marble;
          sticker.style.backgroundPosition = `${(dot(home, f.ux) + 1) * 50}% ${(dot(home, f.uy) + 1) * 50}%`;
          face.appendChild(sticker);
        }
        el.appendChild(face);
      }
      cube.appendChild(el);
      cubies.push({ el, home });
    }

// ---------- the moves ----------
// axis 0/1/2 = x/y/z, layer -1/0/1 along it (y -1 is the top), dir = which way it turns
const SCRAMBLE = [
  { axis: 1, layer: -1, dir: 1 }, // top
  { axis: 0, layer: 1, dir: 1 }, // right
  { axis: 2, layer: 1, dir: -1 }, // front
  { axis: 0, layer: -1, dir: -1 }, // left
];
// each solving move undoes one scramble move, newest first, so the last one solves it
const SOLVE = SCRAMBLE.map((m) => ({ ...m, dir: -m.dir })).reverse();

function turn(st, m, a) {
  const R = rot(m.axis, m.dir * (Math.PI / 2) * a);
  for (const s of st) {
    if (Math.round(s.pos[m.axis]) !== m.layer) continue;
    s.pos = apply(R, s.pos);
    s.R = mul(R, s.R);
    if (a >= 1) { // snap to whole numbers so small errors never build up
      s.pos = s.pos.map(Math.round);
      s.R = s.R.map((r) => r.map(Math.round));
    }
  }
}

// Where every block is at progress p (0 = scrambled; 4 = solved; 1.5 = halfway through the
// second move). Each move eases in and out.
function pose(p) {
  const st = cubies.map((c) => ({ pos: c.home.slice(), R: I() }));
  SCRAMBLE.forEach((m) => turn(st, m, 1));
  for (let i = 0; i < SOLVE.length; i++) {
    const a = ease(clamp01(p - i));
    if (a <= 0) break;
    turn(st, SOLVE[i], a);
    if (a < 1) break;
  }
  return st;
}

// ---------- the loop ----------
// How far through the solve it is at solve-time t (0 = scrambled, 4 = solved).
// Solve: rest, move, rest, move...; then rest solved; then scramble back quickly.
const SOLVE_TIME = 4 * (HOLD + MOVE) + SOLVED;
const LOOP = SOLVE_TIME + 4 * RESCRAMBLE;
function at(t) {
  const k = t % LOOP;
  if (k >= SOLVE_TIME) return 4 - (k - SOLVE_TIME) / RESCRAMBLE; // scrambling again
  const i = Math.min(4, Math.floor(k / (HOLD + MOVE)));
  return i + clamp01((k - i * (HOLD + MOVE) - HOLD) / MOVE);
}

// ---------- where the pieces go when the cube breaks up ----------
// Spots spread around the screen, leaving the next section's words clear. Each piece gets the
// spot in the same direction it sits in the cube, so they fly outward. Worked out again when the screen resizes.
let spots = [];
function layoutSpots() {
  const W = innerWidth, H = innerHeight, n = cubies.length;
  // the next section's words, with a margin round them, measured from the screen's centre
  const keep = { l: -W * 0.28, r: W * 0.28, t: -H * 0.2, b: H * 0.2 };
  if (!preview) {
    const parts = [...next.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width);
    if (parts.length) {
      const m = Math.min(W, H) * 0.08;
      keep.l = Math.min(...parts.map((r) => r.left)) - W / 2 - m;
      keep.r = Math.max(...parts.map((r) => r.right)) - W / 2 + m;
      keep.t = Math.min(...parts.map((r) => r.top)) - H / 2 - m;
      keep.b = Math.max(...parts.map((r) => r.bottom)) - H / 2 + m;
    }
  }
  const cols = Math.max(5, Math.round(Math.sqrt((80 * W) / H))), rows = Math.ceil(80 / cols);
  let rnd = 7; const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647); // the same layout every time
  const outside = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) / cols - 0.5) * W * 0.94 + (rand() - 0.5) * (W / cols) * 0.5;
      const y = ((r + 0.5) / rows - 0.5) * H * 0.92 + (rand() - 0.5) * (H / rows) * 0.5;
      const z = -500 + rand() * 500;
      if (x > keep.l && x < keep.r && y > keep.t && y < keep.b) continue; // over the words: not here
      outside.push({ x, y, z });
    }
  // go round the screen and take every so many, so the pieces spread out evenly
  outside.sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
  spots = Array.from({ length: n }, (_, k) => outside[Math.floor((k * outside.length) / n)] || { x: 0, y: H, z: -800 });
  const order = cubies.map((c, i) => ({ i, a: Math.atan2(c.home[1] + c.home[2] * 0.3, c.home[0] + 0.001) })).sort((a, b) => a.a - b.a);
  order.forEach(({ i }, k) => {
    const c = cubies[i];
    c.spot = spots[k];
    c.delay = (k % 9) * 0.03 + (Math.abs(c.home[0]) + Math.abs(c.home[1]) + Math.abs(c.home[2])) * 0.04; // a ripple
    c.spin = [rand() * 360, rand() * 360, (rand() - 0.5) * 2, (rand() - 0.5) * 2, rand() * 6.28]; // start angles, speeds, phase
  });
}
layoutSpots();
addEventListener("resize", layoutSpots);

// ---------- the scroll ----------
// 0 at the top (the hero), 1 at the end (the next section)
function scrollProgress() {
  const range = scroller.offsetHeight - innerHeight;
  return range > 0 ? clamp01(-scroller.getBoundingClientRect().top / range) : 0;
}

// ---------- every frame ----------
let shown = 0; // the scroll progress being drawn, eased toward the real one so it always moves smoothly
let solveT = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (!cube.offsetWidth) return; // hidden (the work page hides small frames while a work is open)
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = reduced ? 0 : now / 1000;

  const P = preview ? 0 : scrollProgress();
  shown = reduced ? P : shown + (P - shown) * 0.12;
  if (shown < 0.01) solveT += dt; // it only goes on solving while it's whole
  const glide = ease(clamp01(shown / 0.35)); // the cube moves from the hero's right half to the centre
  const burst = clamp01((shown - 0.2) / 0.6); // then breaks up
  const words = clamp01(shown / 0.25); // the hero's words leave
  const enter = clamp01((shown - 0.62) / 0.28); // the next section's words arrive

  // where the whole cube is: the hero's slot, gliding to the centre, floating up and down
  let ox = 0, oy = 0;
  if (!preview) {
    const r = slot.getBoundingClientRect();
    ox = (r.left + r.width / 2 - innerWidth / 2) * (1 - glide);
    oy = (r.top + r.height / 2 - innerHeight / 2) * (1 - glide);
  }
  const lift = reduced ? 0.5 : (Math.sin(t * 1.1) + 1) / 2; // 0 = lowest, 1 = highest
  const fy = -lift * FLOAT * 2 + FLOAT;
  const Rc = [
    rot(2, VIEW.z * deg), rot(0, VIEW.x * deg), rot(1, VIEW.y * deg),
    rot(0, ((t * SPIN.x) % 360) * deg), rot(1, ((t * SPIN.y) % 360) * deg), rot(2, ((t * SPIN.z) % 360) * deg),
  ].reduce(mul);

  // every piece: in the cube (turned with it), or flying out to its spot and turning on its own
  const d = (cube.offsetWidth / 3) * (1 + GAP); // block size plus the gap
  pose(reduced ? 4 : at(solveT)).forEach(({ pos, R }, i) => {
    const c = cubies[i];
    const pa = apply(Rc, pos.map((v) => v * d));
    const inCube = [pa[0] + ox, pa[1] + oy + fy, pa[2]];
    const k = ease(clamp01((burst - c.delay) / (1 - 0.5)));
    if (k <= 0) return (c.el.style.transform = matrix3d(mul(Rc, R), inCube));
    const [a0, b0, sa, sb, ph] = c.spin;
    const Rs = mul(rot(0, (a0 + t * PIECE_SPIN * sa) * deg), rot(1, (b0 + t * PIECE_SPIN * sb) * deg));
    const s = c.spot, out = [s.x, s.y + Math.sin(t * 0.9 + ph) * PIECE_FLOAT, s.z];
    c.el.style.transform = matrix3d(slerp(mul(Rc, R), Rs, k), inCube.map((v, j) => lerp(v, out[j], k)));
  });

  cube.style.setProperty("--dim", (1 - DIM * ease(clamp01((shown - 0.5) / 0.4))).toFixed(3));
  shadow.style.transform = `translate(${ox.toFixed(1)}px, ${(oy + d * 2.3).toFixed(1)}px) scale(${(1 - lift * 0.18).toFixed(3)})`;
  shadow.style.opacity = ((1 - lift * 0.35) * (1 - clamp01(burst * 3))).toFixed(3);
  if (preview) return;
  hero.style.opacity = (1 - words).toFixed(3);
  hero.style.transform = `translateY(${(-40 * words).toFixed(1)}px)`;
  hero.style.pointerEvents = words > 0.5 ? "none" : "";
  next.style.opacity = enter.toFixed(3);
  next.style.transform = `translateY(${(30 * (1 - enter)).toFixed(1)}px)`;
  next.classList.toggle("on", enter > 0.5);
}
requestAnimationFrame(frame);

// show the page once the fonts are in (or after 1.5 s at the latest), so the words never jump
Promise.race([document.fonts?.ready, new Promise((done) => setTimeout(done, 1500))]).then(() => {
  document.documentElement.classList.add("ready");
  layoutSpots(); // the words have their real size now
});

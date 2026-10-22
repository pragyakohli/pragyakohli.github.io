// Crowd: a busy street of people all walking to the right, drawn on a canvas in a flat cartoon style (after
// "Colourful Crowd in Motion.png" in this folder): thick black outlines on white, side-on figures with long legs in
// wide trousers, chunky sneakers with white soles, boxy hoodies and jackets, tote bags, backpacks, caps, beanies,
// headphones. Almost everyone is in greys; a handful wear bright, solid colours (yellow, magenta, blue, green, red).
// Everyone keeps a calm, neutral face. People walk in rows, each a little lower and bigger than the one behind; the rows
// take turns going right and coming left, and everyone in a row keeps the same pace, so the gaps between them stay
// even. The walk is worked out from one angle (the phase): the legs swing like scissors, the arms swing the other
// way, the body bobs. Whoever walks off one side comes back on the other.

const INK = "#161616"; // every outline
const PAPER = "#ffffff";
const LW = 1.3; // outline width, in figure units (a figure is 100 units tall)
const GREYS = ["#f6f6f6", "#dedede", "#bdbdbd", "#999999", "#6f6f6f", "#474747", "#2a2a2a"];
const HAIRS = ["#1c1c1c", "#262626", "#3a3a3a", "#555555"];
const SKIN_GREY = "#e6e6e6", SKIN = "#fdeadf";
const SHOE = "#1c1c1c", SOLE = "#ffffff";
const HAIR_STYLES = ["short", "short", "long", "long", "bob", "bun", "pony", "curly"];
const TOPS = ["hoodie", "jacket", "jacket", "coat"];
const C = { yellow: "#f5e60a", pink: "#d4168c", blue: "#1e6fe6", green: "#108a45", red: "#f2471f", cream: "#f5ecda", black: "#1c1c1c" };
// the people in colour, as in the picture; `at` = [row, share of the screen width] where they start
const BRIGHT = [
  { at: [1, 0.06], hair: "short", hat: "helmet", hatColor: C.blue, trim: C.green, phones: C.red, top: C.yellow, topType: "jacket", trousers: C.pink, bag: "cross", bagColor: C.pink },
  { at: [0, 0.27], hair: "bun", hairColor: C.pink, glasses: "sun", top: C.yellow, topType: "jacket", trousers: C.blue, bag: "tote", bagColor: C.black },
  { at: [1, 0.44], hair: "short", hat: "cap", hatColor: C.green, top: C.red, topType: "jacket", trousers: C.cream, bag: "tote", bagColor: C.blue },
  { at: [0, 0.62], hair: "long", phones: C.yellow, top: C.blue, topType: "hoodie", trousers: C.yellow },
  { at: [1, 0.8], hair: "long", hat: "beanie", hatColor: C.pink, top: C.pink, topType: "jacket", trousers: C.green, hold: "cup" },
  { at: [2, 0.55], hair: "pony", hat: "cap", hatColor: C.yellow, top: C.blue, topType: "jacket", trousers: C.green, bag: "backpack", bagColor: C.red },
  { at: [2, 0.2], hair: "long", hat: "cap", hatColor: C.red, top: C.yellow, topType: "jacket", trousers: C.pink, bag: "tote", bagColor: C.black },
];
const FIRST = [2, 3, 1, 5, 4, 0, 6]; // which of them come first: smaller screens hold fewer people, so fewer are in colour
const BRIGHT_SHARE = 1 / 5; // about one person in five is in colour
// rows of people, built to fit the screen (3 on wide screens, up to 5 on tall ones): size = height against the front
// row's (the back row 0.84, the front 1); dir: 1 = going right, -1 = coming left, row by row in turn
let ROWS = [];
const BACK = 0.84;
// the crowd fills the screen from just under the words down past the bottom edge: the rows' feet are STEP apart and
// the front row's feet CUT below the screen (both shares of the front row's height), as in the picture
const STEP = 0.3, CUT = 0.25;
const A = 0.42; // how far the legs swing either way (radians)

const canvas = document.getElementById("crowd");
const ctx = canvas.getContext("2d");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

let W = 0, H = 0, people = [];
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // the same crowd every time
const pick = (list) => list[Math.floor(rand() * list.length)];

// someone in the grey crowd
function greyPerson(p) {
  const top = Math.floor(rand() * GREYS.length);
  let low = Math.floor(rand() * GREYS.length);
  if (Math.abs(low - top) < 2) low = (top + 3) % GREYS.length; // trousers that differ from the top
  const hair = pick(HAIR_STYLES);
  return {
    ...p, phase: rand() * Math.PI * 2,
    skin: SKIN_GREY, hair, hairColor: pick(HAIRS), top: GREYS[top], topType: pick(TOPS), trousers: GREYS[low],
    hat: hair !== "curly" && rand() < 0.14 ? pick(["cap", "beanie"]) : null, hatColor: pick(GREYS.slice(3)), trim: null,
    phones: rand() < 0.12 ? pick(GREYS) : null, glasses: rand() < 0.15 ? "round" : null,
    bag: rand() < 0.45 ? pick(["tote", "tote", "backpack", "cross"]) : null, bagColor: pick(GREYS),
    hold: rand() < 0.1 ? "phone" : null, crease: rand() < 0.5,
  };
}
// someone from BRIGHT: full colour, everything they don't wear cleared
const dress = (b) => ({ skin: SKIN, hairColor: C.black, hat: null, hatColor: null, trim: null, phones: null, glasses: null, bag: null, bagColor: null, hold: null, crease: true, ...b, bright: true });

function build() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth;
  H = innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  seed = 11;
  people = [];
  // the back row's heads start just under the button (the hero is hidden on the small card)
  const hero = document.querySelector(".hero");
  const top = (hero && hero.offsetParent ? hero.getBoundingClientRect().bottom : 0) + Math.max(20, H * 0.04);
  // tall screens get more rows rather than giant people
  const band = H - top, cap = W * 0.55;
  const k = Math.max(3, Math.min(5, Math.ceil((band / cap - BACK + CUT) / STEP) + 1));
  ROWS = Array.from({ length: k }, (_, r) => ({ size: BACK + ((1 - BACK) * r) / (k - 1), dir: r % 2 ? -1 : 1 }));
  const unit = Math.max(60, Math.min(band / (BACK + (k - 1) * STEP - CUT), W * 0.7)); // the front row's height
  ROWS.forEach((row, r) => {
    row.foot = H + (CUT - (ROWS.length - 1 - r) * STEP) * unit;
    // irregular gaps, as in a real street: some walk in pairs, some have room around them. The whole row keeps one
    // pace, so the gaps hold; span = the row's whole length, so whoever walks off one side comes back in their place.
    const h0 = unit * row.size, m = h0 * 0.6, speed = h0 * 0.3;
    const row0 = [];
    let x = -m;
    while (x < W + m) {
      row0.push(greyPerson({ row, r, h: h0 * (0.95 + rand() * 0.08), m, speed, dir: row.dir, x }));
      x += h0 * (rand() < 0.3 ? 0.24 + rand() * 0.14 : 0.42 + rand() * 0.42);
    }
    for (const p of row0) p.span = x + m;
    people.push(...row0);
  });
  // the ones in colour take the place of whoever is nearest their spot
  const count = Math.max(2, Math.round(people.length * BRIGHT_SHARE));
  FIRST.slice(0, count).forEach((i) => {
    const b = BRIGHT[i], [r, f] = b.at, x = f * W;
    let best = null;
    for (const p of people) if (p.r === r && !p.bright && (!best || Math.abs(p.x - x) < Math.abs(best.x - x))) best = p;
    Object.assign(best, dress(b));
  });
  people.sort((a, b) => a.r - b.r); // far rows first
}

let outline = LW; // the head is drawn scaled up, so it uses a thinner pen to keep every outline the same
function shape(fill, path) {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = outline;
  ctx.strokeStyle = INK;
  ctx.stroke();
}
function line(width, ...pts) {
  ctx.lineWidth = width;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}
// a sleeve from (x, y): the upper part at angle a1 (0 = straight down, + = forward), the lower at a2; a coloured
// stroke over a slightly wider outline stroke. Returns where it ends.
function limb(x, y, len, a1, a2, width, color) {
  const kx = x + Math.sin(a1) * len, ky = y + Math.cos(a1) * len;
  const ex = kx + Math.sin(a2) * len, ey = ky + Math.cos(a2) * len;
  for (const [c, w] of [[INK, width + LW * 2], [color, width]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(kx, ky);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  return [ex, ey];
}

// one person, side on, walking right, feet on footY. Drawn in figure units: 100 = their height.
function drawPerson(p, footY) {
  const ph = p.phase;
  ctx.save();
  ctx.translate(p.x, footY);
  ctx.scale((p.dir || 1) * p.h / 100, p.h / 100); // coming left = drawn mirrored
  ctx.lineCap = ctx.lineJoin = "round";
  const hipY = -(47.5 + 1.2 * Math.cos(2 * ph)), shY = hipY - 27, lean = 2; // the body bobs and leans into the walk
  const legN = A * Math.sin(ph), arm = -0.55 * Math.sin(ph);
  if (p.bag === "backpack") shape(p.bagColor, () => ctx.roundRect(-21 + lean, shY + 2, 11, 22, 3.5));
  drawArm(p, -arm, -2 + lean, shY + 5, 9.5, false); // the far arm, behind the body
  drawLeg(p, -3, hipY, -legN, Math.max(0, -Math.cos(ph))); // the far leg, then the near one
  drawLeg(p, 3, hipY, legN, Math.max(0, Math.cos(ph)));
  shape(p.skin, () => ctx.rect(-0.5 + lean, shY - 6, 5, 7)); // neck
  drawTop(p, hipY, shY, lean);
  drawBag(p, hipY, shY, lean);
  drawHead(p, 2.5 + lean, shY - 11.5);
  drawArm(p, arm, 1 + lean, shY + 5, 10.5, true);
  ctx.restore();
}

// a leg in wide trousers from the hip, and a chunky sneaker. The leg moving forward lifts its foot; the back foot
// tips up onto its toe.
function drawLeg(p, x0, hipY, a, swing) {
  const fx = x0 + Math.tan(a) * -hipY, fy = -5 * swing * swing;
  const tip = a < 0 ? -a * 0.7 : 0, cos = Math.cos(tip), sin = Math.sin(tip);
  const toeX = fx + 8.5; // the shoe turns about its toe
  ctx.save();
  ctx.translate(toeX, fy);
  ctx.rotate(tip);
  shape(SHOE, () => {
    ctx.moveTo(-14, -1);
    ctx.lineTo(-14, -5.5);
    ctx.quadraticCurveTo(-8, -7.6, -3.5, -5.6);
    ctx.quadraticCurveTo(2.6, -4.2, 2.6, -1);
    ctx.closePath();
  });
  shape(SOLE, () => ctx.roundRect(-14.6, -2.6, 17.8, 3, 1.3));
  ctx.restore();
  const ax = toeX - 8.5 * cos + 4.5 * sin, ay = fy - 8.5 * sin - 4.5 * cos; // the ankle, where the hem sits
  const dx = ax - x0, dy = ay - hipY, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, t = 8, b = 8.6;
  shape(p.trousers, () => {
    ctx.moveTo(x0 + nx * t, hipY + ny * t);
    ctx.lineTo(ax + nx * b, ay + ny * b);
    ctx.lineTo(ax - nx * b, ay - ny * b);
    ctx.lineTo(x0 - nx * t, hipY - ny * t);
    ctx.closePath();
  });
  // a little crease down the shin
  if (p.crease) line(LW * 0.8, [x0 + dx * 0.58 - nx * 3, hipY + dy * 0.58 - ny * 3], [x0 + dx * 0.7 - nx * 3.4, hipY + dy * 0.7 - ny * 3.4]);
}

// a boxy top: a hoodie (hood bunched behind the neck, drawstring), a jacket (zip) or a longer coat
function drawTop(p, hipY, shY, lean) {
  const bot = hipY + (p.topType === "coat" ? 14 : 6);
  shape(p.top, () => {
    ctx.moveTo(-11 + lean, shY + 2);
    ctx.quadraticCurveTo(-15 + lean * 0.5, shY + 14, -14, bot);
    ctx.quadraticCurveTo(0, bot + 1.8, 12.5, bot - 1);
    ctx.quadraticCurveTo(13.5, shY + 14, 10.5 + lean, shY + 3);
    ctx.quadraticCurveTo(0 + lean, shY - 3.5, -11 + lean, shY + 2);
    ctx.closePath();
  });
  if (p.topType === "hoodie") {
    shape(p.top, () => ctx.ellipse(-6 + lean, shY - 0.5, 6.5, 4.5, -0.3, 0, Math.PI * 2));
    line(LW * 0.8, [7.5 + lean, shY + 2], [7.8 + lean, shY + 8]);
    line(LW * 0.8, [-13.6, bot - 3.5], [12.4, bot - 4]); // the ribbed hem
  } else {
    line(LW * 0.8, [9 + lean, shY + 3.5], [11.4, bot - 0.5]); // the zip
    line(LW * 0.8, [2 + lean, shY - 1], [5.5 + lean, shY + 3.5], [9 + lean, shY + 1.5]); // the collar
    if (p.topType === "coat") line(LW * 0.8, [-14.4, hipY - 1], [12.8, hipY - 2]);
  }
}

// a tote on the shoulder hanging at the back hip, a backpack's strap, or a small bag worn across the body
function drawBag(p, hipY, shY, lean) {
  if (p.bag === "tote") {
    line(LW * 1.2, [1 + lean, shY + 0.5], [-14.5, hipY - 9]);
    line(LW * 1.2, [3 + lean, shY + 1], [-5, hipY - 9]);
    shape(p.bagColor, () => ctx.roundRect(-18, hipY - 9.5, 16, 18, 1.5));
  } else if (p.bag === "backpack") {
    limb(-2 + lean, shY + 0.5, 9, 0.15, -0.25, 2.8, p.bagColor);
  } else if (p.bag === "cross") {
    line(LW * 1.6, [-9 + lean, shY + 1.5], [9, hipY - 5]);
    shape(p.bagColor, () => ctx.roundRect(6, hipY - 7.5, 10, 9, 2));
  }
}

// a sleeve and a hand; the near hand may hold a coffee cup or a phone up in front of them
function drawArm(p, a, x, y, w, near) {
  const hold = near && p.hold;
  const u = hold ? 0.25 : a, f = hold ? 2.3 : a + 0.25 + Math.max(0, a) * 0.6;
  const [ex, ey] = limb(x, y, 15.5, u, f, w, p.top);
  const hx = ex + Math.sin(f) * (w / 2 + 0.8), hy = ey + Math.cos(f) * (w / 2 + 0.8);
  if (hold === "cup") {
    shape("#ffffff", () => { ctx.moveTo(hx - 2.6, hy - 8); ctx.lineTo(hx + 2.6, hy - 8); ctx.lineTo(hx + 2, hy + 1); ctx.lineTo(hx - 2, hy + 1); ctx.closePath(); });
    shape("#ffffff", () => ctx.roundRect(hx - 3, hy - 9.4, 6, 1.6, 0.6));
  } else if (hold === "phone") shape("#3a3a3a", () => ctx.roundRect(hx - 0.5, hy - 6.5, 2.8, 7, 0.8));
  shape(p.skin, () => ctx.ellipse(hx, hy, 2.7, 3.2, 0, 0, Math.PI * 2));
}

// the head in profile, facing the way they walk
function drawHead(p, hx, hy) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(1.2, 1.2); // a big head
  outline = LW / 1.2;
  const s = p.hair, c = p.hairColor;
  if (s === "bun" && !p.hat) shape(c, () => ctx.arc(-4.8, -8.2, 3.4, 0, Math.PI * 2));
  if (s === "pony") shape(c, () => { ctx.moveTo(-5.5, -4.5); ctx.bezierCurveTo(-11.5, -3, -12, 8, -9.5, 13.5); ctx.bezierCurveTo(-7.5, 9, -5.5, 3, -3.5, -1); ctx.closePath(); });
  shape(p.skin, () => {
    ctx.moveTo(0, -7.6);
    ctx.bezierCurveTo(4.2, -7.6, 6.6, -5, 6.6, -1.5); // forehead
    ctx.lineTo(8.2, 1.4); // nose
    ctx.lineTo(6.6, 2.2);
    ctx.quadraticCurveTo(6.6, 5.6, 4.2, 6.8); // chin
    ctx.quadraticCurveTo(1, 8, -2, 6.6); // jaw
    ctx.bezierCurveTo(-6, 5, -7.2, 1, -6.8, -2);
    ctx.bezierCurveTo(-6.3, -6, -3.5, -7.6, 0, -7.6);
  });
  if (p.hat !== "helmet") drawHair(s, c);
  if (["short", "bun", "pony", "curly"].includes(s) || p.hat === "helmet") {
    shape(p.skin, () => ctx.ellipse(-2.6, 1.2, 1.4, 2, 0, 0, Math.PI * 2)); // ear
  }
  if (p.hat === "cap") {
    shape(p.hatColor, () => { ctx.moveTo(4, -3.6); ctx.lineTo(11.8, -3.1); ctx.quadraticCurveTo(12.8, -1.6, 11, -1.4); ctx.lineTo(4, -1.8); ctx.closePath(); });
    shape(p.hatColor, () => { ctx.moveTo(-7.3, -1.6); ctx.bezierCurveTo(-7.8, -11.6, 6.8, -11.8, 7.2, -3); ctx.quadraticCurveTo(0, -3.6, -7.3, -1.6); });
    shape(p.hatColor, () => ctx.arc(-0.2, -9.6, 0.9, 0, Math.PI * 2));
  } else if (p.hat === "beanie") {
    shape(p.hatColor, () => ctx.arc(-0.6, -12.6, 2.4, 0, Math.PI * 2)); // pompom
    shape(p.hatColor, () => { ctx.moveTo(-7.4, -3); ctx.bezierCurveTo(-8, -13.5, 7.6, -13.5, 7.2, -4); ctx.closePath(); });
    shape(p.hatColor, () => { ctx.moveTo(-7.9, -5.2); ctx.lineTo(7.6, -6); ctx.lineTo(7.4, -2.4); ctx.lineTo(-7.8, -1.6); ctx.closePath(); });
    for (const x of [-4.5, -1, 2.5, 5.5]) line(LW * 0.7, [x, -5.4], [x, -2.2]);
  } else if (p.hat === "helmet") {
    shape(p.hatColor, () => { ctx.moveTo(7.6, -1.4); ctx.bezierCurveTo(8.6, -12.5, -10.5, -13, -8.6, 2.4); ctx.quadraticCurveTo(-4.5, 4.2, -2.6, 0.2); ctx.quadraticCurveTo(2, -2.4, 7.6, -1.4); ctx.closePath(); });
    for (const [col, w] of [[INK, 3.8], [p.trim, 2.2]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(-8, -2.5);
      ctx.bezierCurveTo(-7, -10.4, 3, -11.6, 6.4, -6.2);
      ctx.stroke();
    }
  }
  if (p.phones) {
    for (const [col, w] of [[INK, 2.8], [p.phones, 1.3]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(-2.4, -1);
      ctx.quadraticCurveTo(-2.2, -9.8, 0.8, -9.6);
      ctx.stroke();
    }
    shape(p.phones, () => ctx.ellipse(-2.4, 1, 2.8, 3.4, 0, 0, Math.PI * 2));
  }
  // a neutral face: a dot of an eye, a level brow, a small flat mouth
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(3.9, -0.6, 0.95, 0, Math.PI * 2);
  ctx.fill();
  line(LW * 0.7, [2.6, -3.2], [5.2, -3.5]);
  line(LW * 0.7, [4.7, 4.6], [6, 4.5]);
  if (p.glasses === "round") {
    ctx.lineWidth = LW * 0.7;
    ctx.beginPath();
    ctx.arc(4.2, -0.6, 2.2, 0, Math.PI * 2);
    ctx.stroke();
    line(LW * 0.7, [2, -0.8], [-1, -1.2]);
  } else if (p.glasses === "sun") {
    shape(INK, () => ctx.ellipse(4.6, -0.4, 2.6, 1.8, 0, 0, Math.PI * 2));
    line(LW * 0.8, [2, -0.8], [-1, -1.2]);
  }
  outline = LW;
  ctx.restore();
}

// hair on top of the head (head-centred units); long hair and a bob fall down the back
function drawHair(style, color) {
  if (style === "curly") {
    const curls = [[-5, -6, 3.8], [-1, -8.6, 3.6], [3.4, -8, 3.2], [6, -5, 2.4], [-7.4, -1.6, 3.4], [-6.6, 3.4, 2.8], [-2.4, -5, 3]];
    const all = () => { ctx.beginPath(); for (const [x, y, r] of curls) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); } };
    all();
    ctx.lineWidth = LW * 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    return;
  }
  if (style === "long" || style === "bob") {
    const L = style === "long" ? 26 : 8;
    shape(color, () => {
      ctx.moveTo(6.7, -2.2);
      ctx.bezierCurveTo(7.6, -10, -3, -12, -6.8, -7);
      ctx.bezierCurveTo(-9.5, -3, -9.2, L * 0.5, -9.8, L);
      ctx.quadraticCurveTo(-6, L + 3, -1.8, L - 1.5);
      ctx.quadraticCurveTo(-3.5, 4, -1.4, -1.8);
      ctx.quadraticCurveTo(2.6, -4.6, 6.7, -2.2);
    });
    return;
  }
  shape(color, () => {
    ctx.moveTo(6.5, -2.8);
    ctx.bezierCurveTo(7.5, -9.5, -2, -11.5, -6.2, -7.2);
    ctx.bezierCurveTo(-8.6, -4.5, -8.2, 1.5, -6.5, 4.6);
    ctx.quadraticCurveTo(-3.6, 3, -2.6, -1.2);
    ctx.quadraticCurveTo(1.5, -4.2, 6.5, -2.8);
  });
}


function draw(dt) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  for (const p of people) {
    p.x += p.dir * p.speed * dt;
    p.phase += ((p.speed * dt) / (p.h * 0.39)) * Math.PI; // one step ~ 0.39 of their height
    if (p.dir > 0 && p.x > W + p.m) p.x -= p.span;
    if (p.dir < 0 && p.x < -p.m) p.x += p.span;
    drawPerson(p, p.row.foot);
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  draw(dt);
}

// ---------- index.html?sheet: an illustration sheet ----------
// Every character drawn large and mid-stride on a plain page, one per card, with its name: everyone in colour, a few
// from the grey crowd.
function drawSheet() {
  W = innerWidth;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const cols = W < 700 ? 2 : W < 1100 ? 4 : 6, cell = Math.floor((W - 48) / cols), h = cell * 0.82;
  const names = ["Helmet, headphones", "Pink bun, sunglasses", "Green cap, red jacket", "Blue hoodie", "Beanie and coffee", "Yellow cap, backpack", "Red cap, tote"];
  const cards = BRIGHT.map((b, i) => ({ title: names[i], note: "in colour", p: dress(b) }));
  seed = 5;
  for (const hair of ["short", "long", "bun", "curly", "pony", "bob"]) cards.push({ title: "In the crowd", note: hair + " hair", p: { ...greyPerson({ h }), hair } });
  const rows = Math.ceil(cards.length / cols), top = 96;
  H = top + rows * (cell + 40) + 24;
  canvas.style.position = "static";
  canvas.style.height = H + "px";
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  const small = W < 700;
  ctx.font = `800 ${small ? 24 : 34}px Archivo, sans-serif`;
  ctx.fillText("Crowd: the characters", 24, 52);
  ctx.font = `${small ? 13 : 15}px Archivo, sans-serif`;
  ctx.fillStyle = "#555555";
  ctx.fillText(small ? "Every kind of person, mid-stride." : "Every kind of person in the crowd, mid-stride. Open index.html (without ?sheet) to see them walk.", 24, 78);
  cards.forEach((c, i) => {
    const x = 24 + (i % cols) * cell, y = top + Math.floor(i / cols) * (cell + 40);
    ctx.fillStyle = "#f1f1f1";
    ctx.beginPath();
    ctx.roundRect(x + 6, y, cell - 12, cell, 18);
    ctx.fill();
    drawPerson({ ...c.p, h, x: x + cell / 2, phase: 1.1, dir: 1 }, y + cell * 0.93);
    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = "700 15px Archivo, sans-serif";
    ctx.fillText(c.title, x + 10, y + cell + 20);
    ctx.fillStyle = "#555555";
    ctx.font = "13px Archivo, sans-serif";
    ctx.fillText(c.note, x + 10, y + cell + 36);
  });
}

if (new URLSearchParams(location.search).has("sheet")) {
  document.documentElement.classList.add("sheet");
  const show = () => drawSheet();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(show);
  addEventListener("resize", show);
} else {
  const start = () => { build(); if (reduced) draw(0); };
  addEventListener("resize", start);
  if (document.fonts) document.fonts.ready.then(start); // the words' height settles once the font loads
  build();
  if (reduced) draw(0);
  else requestAnimationFrame(frame);
}

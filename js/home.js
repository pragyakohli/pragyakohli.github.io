// Home page: intro -> reveal -> the 3D first screen.
import { site, location as place, tech, techHighlight, ctas, voice } from "./content.js";
import { audio } from "./audio.js";
import { runBoot } from "./boot.js";
import { createScene } from "./scene.js";
import { pixelWipe, reducedMotion, scramble, sleep, wireSfx } from "./fx.js";
import { asciiCircuit } from "./ascii-circuit.js";

window.__appStarted = true; // tells js/fallback.js the page loaded fine

const $ = (s) => document.querySelector(s);

const scene = createScene($("#gl"));

// ---------- text ----------
$("#heroTitle").dataset.text = `[ ${site.headline} ]`;
$("#heroSub").dataset.text = site.tagline;
document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = site.name));
$("#metaModule").textContent = `HELLO, I'M ${site.name}`;
$("#metaFacility").textContent = `BASED IN ${place.toUpperCase()}`;
$("#ctaHeading").textContent = ctas.heading;
for (const [id, c, say] of [["#ctaConnect", ctas.connect, voice.connect], ["#ctaConcept", ctas.concept]]) {
  const el = $(id);
  el.href = c.href;
  if (say) el.dataset.say = say;
  el.querySelector("b").textContent = c.title;
  el.querySelector("span").textContent = c.text;
  el.querySelector("em").textContent = `-> ${c.action}`;
}

// ---------- clock ----------
function clocks() {
  const now = new Date();
  $("#metaUnix").textContent = now.toLocaleTimeString();
}
clocks();
setInterval(clocks, 1000);

$("#audioToggle").addEventListener("click", () => audio.set(!audio.on));

// ---------- nav ----------
wireSfx();

// ---------- technologies screen ----------
// Flow: screen 5 -> (scroll) camera flies into the 3D core, scene fades to paper, circuit grows from
// the centre -> every name appears by itself, one after another (scrolling meanwhile just finishes it at
// once) -> "SCROLL -> NEXT" -> screen 7 (two buttons), which slides in sideways. Scrolling up goes back.
const techEl = $("#tech");
const svg = $("#techCircuit");
const namesEl = $("#techNames");
const allNames = tech.flatMap((g) => g.items);
// All names appear over this many scrolls (one group per scroll), group sizes as even as possible.
const STEP_COUNT = Math.min(2, allNames.length);
const steps = [];
for (let i = 0, k = 0; i < STEP_COUNT; i++) {
  const size = Math.round((allNames.length - k) / (STEP_COUNT - i));
  steps.push(Array.from({ length: size }, (_, j) => k + j));
  k += size;
}
const pad2 = (n) => String(n).padStart(2, "0");
const rnd = (a, b) => a + Math.random() * (b - a);

let lines = []; // one <g> per name
let labels = []; // one label per name
let decos = []; // background circuit lines without names

function lineMarkup(d, end, cls = "") {
  return `<g class="${cls}"><path class="trace" d="${d}" pathLength="1"/><path class="pulse" d="${d}" pathLength="1" style="--d:${rnd(2.5, 6).toFixed(2)}s;--dl:${rnd(0, 2).toFixed(2)}s"/>${
    end ? `<circle class="node" cx="${end[0]}" cy="${end[1]}" r="5"/>` : ""
  }</g>`;
}

// Places every name on a grid (label to the right of its node) and routes each circuit line
// along the empty gaps between rows, so lines never run through a name.
function buildLayout() {
  const W = innerWidth, H = innerHeight;
  const phone = W < 760;
  const cols = phone ? 2 : W < 1100 ? 3 : 4; // tablets get three columns so long names don't run into each other
  const rows = Math.ceil(allNames.length / cols);
  const left = W * (phone ? 0.06 : 0.08), right = W * (phone ? 0.97 : 0.95);
  // the lowest row stays clear of the SCROLL -> NEXT button at the bottom of the screen
  const top = H * (phone ? 0.26 : 0.24), bottom = Math.max(top + 120, Math.min(H * 0.84, H - (phone ? 130 : 170)));
  const cw = (right - left) / cols;
  const ch = (bottom - top) / Math.max(1, rows - 1);
  const rowY = (r) => top + ch * r;
  const gapY = (r, below) => Math.min(H * 0.95, Math.max(H * 0.07, rowY(r) + (below ? ch / 2 : -ch / 2)));

  // Fill slots row by row, then shuffle which name goes where.
  let slots = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      slots.push({ r, c, x: left + cw * c + cw * 0.06 + rnd(-cw * 0.03, cw * 0.03), y: rowY(r) + rnd(-ch * 0.08, ch * 0.08) });
  slots.sort(() => Math.random() - 0.5);
  if (phone) {
    // Phones: two columns either side of the middle, where the circuit runs. The short names go in the
    // left column and the long ones in the right, which has more room, so no name reaches the middle
    // or the next column. Each column's order is still shuffled.
    const byLength = allNames.map((_, i) => i).sort((a, b) => allNames[a].length - allNames[b].length);
    const shuffled = () => [...Array(rows).keys()].sort(() => Math.random() - 0.5);
    const rowsFor = [shuffled(), shuffled()];
    slots = [];
    byLength.forEach((name, k) => {
      const c = k < rows ? 0 : 1, r = rowsFor[c][k % rows];
      slots[name] = { r, c, x: c ? W / 2 + 34 : 36 + rnd(0, 8), y: rowY(r) + rnd(-ch * 0.06, ch * 0.06) };
    });
  }

  let markup = "";
  // Lines that grow OUT of the centre (where the 3D core was) to the screen edges, running along
  // the row gaps and turning at column boundaries. They draw in right after the fly-in.
  const cx = W / 2, cy = H / 2;
  const burst = phone ? 4 : 8;
  for (let i = 0; i < burst; i++) {
    const toRight = i % 2 === 0;
    const gy = gapY(Math.floor(rnd(0, rows)), Math.random() < 0.5);
    const col = toRight ? Math.floor(rnd(cols / 2 + 0.5, cols)) : Math.floor(rnd(1, cols / 2 + 0.5));
    const xm = left + cw * col - 16;
    markup += lineMarkup(`M${cx} ${cy} H${xm} V${gy} H${toRight ? W : 0}`, null, "deco");
  }
  markup += `<g class="deco core-node"><circle cx="${cx}" cy="${cy}" r="14"/><circle cx="${cx}" cy="${cy}" r="5"/></g>`;
  const labelHtml = [];
  allNames.forEach((name, i) => {
    const { r, y } = slots[i];
    // keep the whole label on screen: its width is estimated from the name (monospace), and it sits 14px right of x
    const labelW = phone ? 20 + name.length * 6.8 : 64 + name.length * 10;
    const x = Math.min(slots[i].x, W - (phone ? 8 : 12) - 14 - labelW);
    const fromLeft = Math.random() < (x < W / 2 ? 0.8 : 0.25); // mostly enter from the nearer side
    const gy = gapY(r, Math.random() < 0.5) + rnd(-ch * 0.06, ch * 0.06);
    const xv = x - (phone ? 20 + rnd(0, 6) : 26 + rnd(0, 14)); // the line turns just left of its own node
    markup += lineMarkup(`M${fromLeft ? 0 : W} ${gy} H${xv} V${y} H${x}`, [x, y], "name-line");
    labelHtml.push(
      `<div class="tech-name${techHighlight.includes(name) ? " hot" : ""}" style="left:${x}px;top:${y}px"><small>${pad2(i + 1)}</small><i></i><span data-text="${name}">${name}</span></div>`
    );
  });
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = markup;
  namesEl.innerHTML = labelHtml.join("");
  decos = [...svg.querySelectorAll(".deco")];
  lines = [...svg.querySelectorAll(".name-line")];
  labels = [...namesEl.children];
}

let mode = "home"; // "home" | "tech"
let shown = 0; // how many name groups are visible
let busy = false;
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

let doneShown = false;
function updateCue() {
  const done = shown >= steps.length;
  if (done && !doneShown) {
    const el = $("#techDone");
    el.classList.add("on");
    scramble(el, "[ TECHNOLOGY COMPLETE ]", 700);
    audio.confirm();
  }
  if (!done) $("#techDone").classList.remove("on");
  doneShown = done;
  // the cue stays hidden while the names play in, then invites one scroll to move on
  const touch = matchMedia("(hover: none)").matches;
  $("#techCue").textContent = touch ? "SWIPE -> NEXT" : "SCROLL -> NEXT";
  $("#techCueBtn").classList.toggle("waiting", !done);
  $("#techCueBtn").classList.toggle("more", done);
}

// Draws the next group's lines, then pops in each name one after another (`gap` ms apart).
// `my` is the reveal run it belongs to: a newer run (or finishing early) stops it.
async function showStep(s, gap = 260, my = run) {
  const ids = steps[s];
  for (let j = 0; j < ids.length; j++) {
    if (my !== run) return;
    const i = ids[j];
    lines[i].classList.add("on");
    setTimeout(() => {
      labels[i].classList.add("on");
      const span = labels[i].querySelector("span");
      scramble(span, span.dataset.text, 450);
      audio.tick();
    }, 550);
    await sleep(gap);
  }
}

// Plays every remaining group in by itself, quickly (about 2 s for the whole list).
let run = 0;
async function revealAll() {
  const my = ++run;
  for (let s = shown; s < steps.length; s++) {
    await showStep(s, 130, my);
    if (my !== run) return;
    shown = s + 1;
  }
  await sleep(550); // the last names finish popping in
  if (my === run) updateCue();
}
// A scroll while the names are still playing: show the rest at once instead of moving on.
function finishReveal() {
  showAllNamesInstantly();
}

// Parallax crossfade: screen 5 drifts left and fades while screen 6 fades in from the right,
// both at the same time. The text moves faster than the 3D scene behind it (parallax).
const XF_MS = reducedMotion ? 1 : 1300;
const ctaEl = $("#cta");
const ctaSvg = $("#ctaCircuit");
// both circuits are drawn as ASCII characters; the SVGs only hold the line data
asciiCircuit(svg);
asciiCircuit(ctaSvg);

// ---------- screen 5 <-> screen 6: fly into the 3D core ----------
const FLY_MS = reducedMotion ? 1 : 1500;
async function enterTech() {
  busy = true;
  audio.sweep();
  buildLayout();
  shown = 0;
  updateCue();

  // text fades first, then the camera flies into the core while the scene fades to paper
  const textOut = $("main").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: "forwards" });
  const vigOut = $(".vignette").animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLY_MS, fill: "forwards" });
  const flying = scene.flyTo(1, FLY_MS);
  // near the end of the flight the grid fades in and the circuit grows out of the centre
  await sleep(FLY_MS * 0.62);
  techEl.hidden = false;
  techEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: "ease-out" });
  decos.forEach((g, i) => setTimeout(() => g.classList.add("on"), 120 + i * 70));
  await flying;
  mode = "tech";
  enterTech.anims = { textOut, vigOut };
  await sleep(350);
  busy = false;
  revealAll(); // not awaited: scrolling during it is allowed (and finishes it)
}

// Back to screen 5 from screen 6 (scroll up) or from screen 7 (via [HOME]): the circuit fades,
// the camera pulls back out of the core, and the text returns.
async function exitTech(from = techEl) {
  busy = true;
  audio.sweep();
  // the circuit fades out while the camera is already pulling back (no blank moment)
  const out = from.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: "forwards" });
  const { textOut, vigOut } = enterTech.anims || {};
  const flying = scene.flyTo(0, FLY_MS);
  vigOut?.cancel();
  $(".vignette").animate([{ opacity: 0 }, { opacity: 1 }], { duration: FLY_MS });
  out.finished.then(() => {
    from.hidden = true;
    techEl.hidden = true;
    out.cancel();
    ctaEl.classList.remove("in");
    decos.forEach((g) => g.classList.remove("on"));
  });
  await sleep(FLY_MS * 0.6);
  textOut?.cancel();
  $("main").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
  await flying;
  shown = 0;
  mode = "home";
  busy = false;
}

// ---------- screen 6 <-> screen 7: sideways push ----------
// Circuit lines from the screen edges into the sides and tops of the two buttons.
function buildCtaCircuit() {
  const W = innerWidth, H = innerHeight;
  const [a, b] = [$("#ctaConnect"), $("#ctaConcept")].map((el) => el.getBoundingClientRect());
  let markup = "";
  // phones: the cards fill the width, so there's no room for lines into their sides - only the ones from below
  for (let i = 0; i < (W < 760 ? 0 : 3); i++) {
    const y = a.top + ((i + 1) / 4) * a.height;
    const ys = rnd(H * 0.08, H * 0.92), xm = rnd(W * 0.03, Math.max(W * 0.04, a.left - 40));
    markup += lineMarkup(`M0 ${ys} H${xm} V${y} H${a.left - 12}`, [a.left - 12, y], "cta-line");
    const y2 = b.top + ((i + 1) / 4) * b.height;
    const ys2 = rnd(H * 0.08, H * 0.92), xm2 = rnd(Math.min(W * 0.97, b.right + 40), W * 0.97);
    markup += lineMarkup(`M${W} ${ys2} H${xm2} V${y2} H${b.right + 12}`, [b.right + 12, y2], "cta-line");
  }
  if (W < 760) {
    // phones: the cards are stacked, so two lines come up from the bottom into the lower card, a mirror
    // image of each other either side of the CHOOSE ONE label
    const cue = ctaEl.querySelector(".scroll-cue").getBoundingClientRect();
    const mid = W / 2, turn = (b.bottom + 12 + cue.top) / 2, reach = b.width * 0.28;
    for (const side of [-1, 1]) {
      const x = mid + side * reach, xs = mid + side * W * 0.4;
      // short screens: the label sits right under the card, so each line just runs straight up beside it
      markup += cue.top - b.bottom < 70
        ? lineMarkup(`M${xs} ${H} V${b.bottom + 12}`, [xs, b.bottom + 12], "cta-line")
        : lineMarkup(`M${xs} ${H} V${turn} H${x} V${b.bottom + 12}`, [x, b.bottom + 12], "cta-line");
    }
  } else {
    for (const r of [a, b]) {
      const x = r.left + r.width / 2 + rnd(-r.width * 0.25, r.width * 0.25);
      markup += lineMarkup(`M${rnd(W * 0.1, W * 0.9)} ${H} V${rnd(r.bottom + 30, H * 0.95)} H${x} V${r.bottom + 12}`, [x, r.bottom + 12], "cta-line");
    }
  }
  ctaSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  ctaSvg.innerHTML = markup;
}

// Screen 6 -> 7 is a sideways push: screen 6 slides out to the left while screen 7 slides in
// from the right (scrolling back up reverses it).
const slideX = (el, from, to, fill = "none") =>
  el.animate([{ translate: `${from}vw 0` }, { translate: `${to}vw 0` }], { duration: XF_MS, easing: EASE, fill });

async function enterCta() {
  busy = true;
  audio.sweep();
  ctaEl.style.opacity = 0;
  ctaEl.hidden = false; // must be visible to measure the buttons for the circuit
  ctaEl.classList.remove("in");
  buildCtaCircuit();
  ctaEl.style.opacity = "";
  const out = slideX(techEl, 0, -100, "forwards");
  slideX(ctaEl, 100, 0);
  await sleep(XF_MS * 0.45);
  ctaEl.classList.add("in");
  ctaSvg.querySelectorAll("g").forEach((g, i) => setTimeout(() => g.classList.add("on"), i * 90));
  await out.finished;
  techEl.hidden = true;
  out.cancel();
  mode = "cta";
  busy = false;
}

async function exitCta() {
  busy = true;
  audio.sweep();
  techEl.hidden = false;
  const out = slideX(ctaEl, 0, 100, "forwards");
  slideX(techEl, -100, 0);
  await out.finished;
  ctaEl.hidden = true;
  out.cancel();
  ctaEl.classList.remove("in");
  mode = "tech";
  busy = false;
}

async function forward() {
  if (busy) return;
  if (mode === "home") return enterTech();
  if (mode === "cta") return; // last screen
  if (shown < steps.length) finishReveal();
  else enterCta();
}
async function backward() {
  if (busy || mode === "home") return;
  if (mode === "cta") return exitCta();
  run++; // stop any names still playing in
  exitTech();
}

// Rebuild positions on resize, keeping what is already visible (without re-animating it).
// On phones the address bar showing or hiding changes only the height: the names then stay where they are.
let lastWidth = innerWidth;
addEventListener("resize", () => {
  const widthChanged = innerWidth !== lastWidth;
  lastWidth = innerWidth;
  if (mode === "cta") {
    buildCtaCircuit();
    ctaSvg.querySelectorAll("g").forEach((g) => g.classList.add("on"));
  }
  if (mode !== "tech" || !widthChanged) return;
  techEl.classList.add("instant");
  buildLayout();
  decos.forEach((g) => g.classList.add("on"));
  for (let s = 0; s < shown; s++) for (const i of steps[s]) (lines[i].classList.add("on"), labels[i].classList.add("on"));
  requestAnimationFrame(() => techEl.classList.remove("instant"));
});

let ready = false; // ignore scrolling until the intro has finished
let wheelLock = 0;
addEventListener(
  "wheel",
  (e) => {
    if (!ready || Math.abs(e.deltaY) < 15 || performance.now() < wheelLock) return;
    wheelLock = performance.now() + 700;
    e.deltaY > 0 ? forward() : backward();
  },
  { passive: true }
);
let touchY = null;
addEventListener("touchstart", (e) => (touchY = e.touches[0].clientY), { passive: true });
addEventListener("touchend", (e) => {
  if (!ready || touchY === null) return;
  const dy = touchY - e.changedTouches[0].clientY;
  if (Math.abs(dy) > 50) dy > 0 ? forward() : backward();
  touchY = null;
});
// the SCROLL cues are buttons too, for anyone who'd rather click or tap than scroll
document.querySelectorAll("[data-cue]").forEach((b) =>
  b.addEventListener("click", () => ready && (b.dataset.cue === "up" ? backward() : forward()))
);
addEventListener("keydown", (e) => {
  if (!ready) return;
  if (e.key === " " && e.target.closest?.("button, a")) return; // Space on a focused button presses that button instead
  if (["ArrowDown", "PageDown", " "].includes(e.key)) forward();
  if (["ArrowUp", "PageUp"].includes(e.key)) backward();
});
// [CONNECT] jumps to screen 7 from anywhere on this page.
// Shows every technology name at once (no animation), so screen 6 is complete behind screen 7.
function showAllNamesInstantly() {
  run++; // stops names that are still playing in
  techEl.classList.add("instant");
  decos.forEach((g) => g.classList.add("on"));
  lines.forEach((g) => g.classList.add("on"));
  labels.forEach((l) => l.classList.add("on"));
  shown = steps.length;
  updateCue();
  requestAnimationFrame(() => techEl.classList.remove("instant"));
}
async function goConnect() {
  if (!ready || busy || mode === "cta") return;
  if (mode === "tech") {
    showAllNamesInstantly();
    return enterCta();
  }
  // From screen 5: fly into the core as usual, but land on screen 7.
  busy = true;
  audio.sweep();
  buildLayout();
  showAllNamesInstantly();
  const textOut = $("main").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: "forwards" });
  const vigOut = $(".vignette").animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLY_MS, fill: "forwards" });
  const flying = scene.flyTo(1, FLY_MS);
  await sleep(FLY_MS * 0.62);
  ctaEl.style.opacity = 0;
  ctaEl.hidden = false; // visible so the buttons can be measured for the circuit
  ctaEl.classList.remove("in");
  buildCtaCircuit();
  ctaEl.style.opacity = "";
  ctaEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: "ease-out" });
  ctaEl.classList.add("in");
  ctaSvg.querySelectorAll("g").forEach((g, i) => setTimeout(() => g.classList.add("on"), 120 + i * 90));
  await flying;
  enterTech.anims = { textOut, vigOut };
  mode = "cta";
  busy = false;
}

// [HOME] goes back to screen 5 instead of reloading (which would replay the intro), and says the welcome again
// (sound ON only; not during the intro, which ends with its own welcome).
document.querySelector("[data-home]").addEventListener("click", (e) => {
  e.preventDefault();
  if (ready) audio.say(voice.welcome);
  if (busy) return;
  if (mode === "tech") exitTech();
  if (mode === "cta") exitTech(ctaEl);
});

// ---------- intro -> reveal ----------
async function start() {
  // The intro plays on every visit, except when coming back from the work page.
  const fromWork = /\/(work|contact)\.html/.test(document.referrer) || location.hash === "#connect";
  let boot;
  if (fromWork) {
    audio.restore();
    boot = $("#boot");
  } else {
    boot = await runBoot();
  }
  boot.remove();
  document.body.classList.remove("booting");
  // pixel reveal only after the intro; coming back from the work page shows the page directly
  const reveal = fromWork || reducedMotion ? Promise.resolve() : pixelWipe({ mode: "reveal", duration: 1400 });
  document.querySelector(".hud").classList.add("on");
  await sleep(600);
  await scramble($("#heroTitle"), $("#heroTitle").dataset.text, 1100);
  scramble($("#heroSub"), $("#heroSub").dataset.text, 900);
  $("#hero").classList.add("in");
  await reveal;
  // the welcome after the intro. Coming back from the other pages it was already said by their [HOME] link, as it
  // was clicked (browsers don't allow speech on a page nobody has clicked yet). The scroll cue waits for it.
  if (!fromWork) await audio.say(voice.welcome);
  await sleep(fromWork ? 300 : 700);
  $("#hero").classList.add("cue");
  ready = true;
  // Arrived from [CONNECT] on the work page: go straight on to screen 7.
  if (location.hash === "#connect") goConnect();
}
start();

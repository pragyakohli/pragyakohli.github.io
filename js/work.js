// Concept work page: a gallery of big live screens, each running its shader study (or a whole page of its own,
// like the solar house, shown in a frame). On wide screens with a mouse it is one row that moves sideways as the
// page scrolls down; elsewhere one card per row.
// The works themselves are in work/.
// Clicking one opens it full screen (the "case" view); BACK, Esc or Q closes it again.
import { site } from "./content.js";
import { works } from "../work/index.js";
import { audio } from "./audio.js";
import { ShaderView } from "./shaders.js";
import { wireSfx } from "./fx.js";
import { asciiCircuit } from "./ascii-circuit.js";

window.__appStarted = true; // tells js/fallback.js the page loaded fine

const $ = (s) => document.querySelector(s);
const pad = (n, k = 2) => String(n).padStart(k, "0");
// a work that is a whole page (work/<name>/index.html) is shown inside a frame
// (the small card uses the work's clean `preview` page when it has one; without one the full page is shrunk to fit)
const pageFrame = (w, card = false) =>
  `<iframe src="work/${(card && w.preview) || w.page}" title="${w.title}" tabindex="-1"${card && !w.preview ? ' class="shrunk"' : ""}></iframe>`;

audio.restore();
$("#audioToggle").addEventListener("click", () => audio.set(!audio.on));
document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = site.name));

// ---------- the gallery ----------
const grid = $("#grid");
const total = pad(works.length, 4);
$("#galCount").textContent = `01 / ${pad(works.length)}`; // kept up to date as the row moves
const tiles = works.map((w, i) => {
  const b = document.createElement("button");
  b.className = "tile";
  b.dataset.sfx = "";
  b.setAttribute("aria-label", `Open ${w.title}${w.business ? `, for ${w.business}` : ""}`);
  b.setAttribute("aria-describedby", `tile-about-${i}`);
  b.innerHTML = `
    <span class="tile-num"><b>${pad(i + 1, 4)}</b><span>/ ${total}</span></span>
    <span class="tile-screen">${w.frag ? "<canvas></canvas>" : ""}${w.hero ? '<span class="tile-hero"></span>' : ""}</span>
    <span class="tile-name"></span>
    <span class="tile-biz"></span>
    <span class="tile-about" id="tile-about-${i}"><span class="tile-fit"></span><span class="tile-tech"></span></span>`;
  b.querySelector(".tile-name").textContent = w.title;
  b.querySelector(".tile-biz").textContent = w.business ? `for ${w.business.toLowerCase()}` : "";
  // why it suits that business, then what it is built with
  b.querySelector(".tile-fit").textContent = w.fit || "";
  const tech = b.querySelector(".tile-tech");
  if (w.tech?.length) {
    tech.innerHTML = `<span class="tile-tech-label">BUILT WITH</span>`;
    for (const t of w.tech) tech.insertAdjacentHTML("beforeend", "<i></i>"), (tech.lastChild.textContent = t);
  }
  if (w.hero) b.querySelector(".tile-hero").textContent = w.hero.title;
  grid.appendChild(b);
  const view = w.frag ? new ShaderView(b.querySelector("canvas")) : null;
  if (view) view.frag = w.frag;
  b.addEventListener("click", () => openCase(i));
  // each screen reacts to the pointer while it is hovered
  // (a page in a frame gets the pointer passed in, since the frame itself can't be pointed at;
  //  see work/mirror/script.js)
  const screen = b.querySelector(".tile-screen");
  b.addEventListener("pointermove", (e) => {
    const r = screen.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (view) view.u.mouse = [x, 1 - y];
    screen.querySelector("iframe")?.contentWindow?.postMessage({ pointer: [x, y] }, location.origin);
  });
  b.addEventListener("pointerleave", () => screen.querySelector("iframe")?.contentWindow?.postMessage({ pointer: null }, location.origin));
  return { view, el: b, screen, w, near: false };
});

// Only the screens on or near the screen run: a page in a frame is loaded when it comes near and taken out
// again when it is far away (the screens are big, and nine live pages at once would be heavy).
function updateNear() {
  const W = innerWidth, H = innerHeight;
  for (const t of tiles) {
    const r = t.screen.getBoundingClientRect();
    const near = r.right > -W * 0.5 && r.left < W * 1.5 && r.bottom > -H * 0.5 && r.top < H * 1.5;
    if (near === t.near) continue;
    t.near = near;
    if (!t.w.page) continue;
    if (near) t.screen.insertAdjacentHTML("afterbegin", pageFrame(t.w, true));
    else t.screen.querySelector("iframe")?.remove();
  }
}

// ---------- wide screens with a mouse: the row moves sideways as the page scrolls ----------
const wideQuery = matchMedia("(min-width: 900px) and (hover: hover) and (pointer: fine)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const gallery = $("#gallery");
let wide = false, rowX = 0, rowMax = 0;
function layoutGallery() {
  wide = wideQuery.matches;
  document.body.classList.toggle("gallery-h", wide);
  document.body.classList.toggle("custom-cursor", wide && !reducedMotion);
  if (!wide) {
    gallery.style.height = "";
    grid.style.transform = "";
    return;
  }
  // the page is as tall as the row is wide, so scrolling down to the end moves the row to its end
  rowMax = Math.max(0, grid.scrollWidth - document.documentElement.clientWidth);
  gallery.style.height = `${innerHeight + rowMax}px`;
}
// the lines are redrawn only when the screen size or the layout changes, not on every re-measure
function layoutLines() {
  const key = `${wide}|${document.documentElement.clientWidth}|${innerHeight}`;
  if (key === linesFor) return;
  linesFor = key;
  drawLines();
}
// ---------- circuit lines behind the gallery ----------
// The same ASCII circuit as the home page (js/ascii-circuit.js draws these SVG paths as  - | + O  and a
// moving red  * ). They are fixed to the screen; the cards have the paper behind them, so the lines only
// show in the gaps between them and around the edges.
const circuit = $("#galleryCircuit");
const rnd = (a, b) => a + Math.random() * (b - a);
const lineMarkup = (d, end, cls = "") =>
  `<g class="${cls}"><path class="trace" d="${d}" pathLength="1"/><path class="pulse" d="${d}" pathLength="1" style="--d:${rnd(3, 7).toFixed(2)}s;--dl:${rnd(0, 2).toFixed(2)}s"/>${
    end ? `<circle class="node" cx="${end[0]}" cy="${end[1]}" r="5"/>` : ""
  }</g>`;
function drawLines() {
  const W = document.documentElement.clientWidth, H = innerHeight;
  const r = (v) => Math.round(v);
  let markup = "";
  if (wide) {
    // a line along above the numbers and one along under the cards, joined down both sides,
    // and a branch coming down from under the nav bar and one up from the bottom
    const cmd = $(".work-cmd").getBoundingClientRect(), num = tiles[0].el.querySelector(".tile-num").getBoundingClientRect();
    const bottom = Math.max(...tiles.map((t) => t.el.getBoundingClientRect().bottom));
    const prog = $(".gallery-progress").getBoundingClientRect();
    const y1 = r((cmd.bottom + num.top) / 2), y2 = r((bottom + prog.top) / 2);
    const xl = r(W * 0.03), xr = r(W * 0.97);
    markup += lineMarkup(`M0 ${y1} H${W}`, null, "deco");
    markup += lineMarkup(`M${W} ${y2} H0`, null, "deco");
    markup += lineMarkup(`M${xl} ${y1} V${y2}`, [xl, y2]);
    markup += lineMarkup(`M${xr} ${y2} V${y1}`, [xr, y1]);
    const top = r($(".hud").getBoundingClientRect().bottom + 14); // starts under the nav bar, not through it
    markup += lineMarkup(`M${r(W * 0.62)} ${top} V${y1}`, [r(W * 0.62), y1], "deco");
    markup += lineMarkup(`M${r(W * 0.38)} ${H} V${y2}`, [r(W * 0.38), y2], "deco");
  } else {
    // phones and tablets: a line down each side margin, joined across in two places (seen between the cards)
    const x = W < 600 ? 8 : 20, xl = x, xr = W - x;
    markup += lineMarkup(`M${xl} 0 V${H}`);
    markup += lineMarkup(`M${xr} ${H} V0`);
    markup += lineMarkup(`M${xl} ${r(H * 0.38)} H${xr}`, null, "deco");
    markup += lineMarkup(`M${xr} ${r(H * 0.74)} H${xl}`, null, "deco");
  }
  circuit.setAttribute("viewBox", `0 0 ${W} ${H}`);
  circuit.innerHTML = markup;
  requestAnimationFrame(() => circuit.querySelectorAll("g").forEach((g) => g.classList.add("on"))); // drawn in
}
asciiCircuit(circuit);
let linesFor = "";

// where the row should be for the current scroll
const rowTarget = () => Math.min(rowMax, Math.max(0, scrollY - gallery.offsetTop));
// the scroll that brings work i to the left of the screen
const scrollFor = (i) => gallery.offsetTop + Math.min(rowMax, Math.max(0, tiles[i].el.offsetLeft - innerWidth * 0.06));
function showTile(i, smooth = false) {
  if (wide) scrollTo({ top: scrollFor(i), behavior: smooth && !reducedMotion ? "smooth" : "instant" });
  else tiles[i].el.scrollIntoView({ block: "center", behavior: smooth && !reducedMotion ? "smooth" : "instant" });
}
function updateRow(dt) {
  if (!wide) return;
  const to = rowTarget();
  rowX = reducedMotion ? to : rowX + (to - rowX) * (1 - Math.exp(-dt / 90)); // eased
  if (Math.abs(to - rowX) < 0.3) rowX = to;
  grid.style.transform = `translate3d(${-rowX.toFixed(1)}px, 0, 0)`;
  // which work is in view, and how far along the row is
  atEnd = rowMax > 0 && rowX > rowMax - 4;
  let k = 0;
  tiles.forEach((t, i) => t.el.offsetLeft - rowX < innerWidth * 0.45 && (k = i));
  if (atEnd) k = tiles.length - 1; // the last work never reaches the left, but at the end it is the one in view
  $("#galCount").textContent = `${pad(k + 1)} / ${pad(works.length)}`;
  $("#galBar").style.width = `${rowMax ? (rowX / rowMax) * 100 : 0}%`;
}
let atEnd = false;
// "SCROLL" hints (by the counter on wide screens, at the bottom on phones): gone after the first scroll
addEventListener("scroll", () => scrollY > 40 && document.body.classList.add("scrolled"), { passive: true });
addEventListener("resize", () => {
  layoutGallery();
  layoutLines();
  rowX = rowTarget();
});
wideQuery.addEventListener("change", () => (layoutGallery(), layoutLines()));
// the row's width also changes when the font arrives or the page's scrollbar appears, without a resize event
new ResizeObserver(() => layoutGallery()).observe(grid);
new ResizeObserver(() => layoutGallery()).observe(document.documentElement);
// left and right arrows move one work along; Tab onto a work brings it into view
addEventListener("keydown", (e) => {
  if (!wide || caseOpen || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
  let k = 0;
  tiles.forEach((t, i) => t.el.offsetLeft - rowTarget() < innerWidth * 0.3 && (k = i));
  showTile(Math.min(works.length - 1, Math.max(0, k + (e.key === "ArrowRight" ? 1 : -1))), true);
  e.preventDefault();
});
tiles.forEach((t, i) =>
  t.el.addEventListener("focus", () => {
    if (!wide) return;
    const left = t.el.offsetLeft - rowTarget();
    if (left < 0 || left + t.el.offsetWidth > innerWidth) showTile(i);
  }),
);

// ---------- the round cursor ----------
// a dot that grows into a circle reading OPEN over a work; elsewhere a small label beside it says to scroll
// ("SCROLL ->", or "<- SCROLL BACK" once the row is at its end)
const cursor = $("#cursor"), cursorHint = $("#cursorHint");
const mouse = { x: -100, y: -100 }, dot = { x: -100, y: -100 };
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  const overGallery = !!e.target.closest?.(".gallery");
  cursor.classList.toggle("out", !overGallery);
  cursor.classList.toggle("big", !!e.target.closest?.(".tile"));
});
document.documentElement.addEventListener("pointerleave", () => cursor.classList.add("out"));
function updateCursor(dt) {
  if (!document.body.classList.contains("custom-cursor")) return;
  const k = 1 - Math.exp(-dt / 60);
  dot.x += (mouse.x - dot.x) * k;
  dot.y += (mouse.y - dot.y) * k;
  cursor.style.left = `${dot.x}px`;
  cursor.style.top = `${dot.y}px`;
  if (atEnd !== cursor.classList.contains("back")) {
    cursor.classList.toggle("back", atEnd);
    cursorHint.textContent = atEnd ? "\u2190 SCROLL BACK" : "SCROLL \u2192";
  }
}

// ---------- full-screen view ----------
const caseView = new ShaderView($("#caseCanvas"));
let caseOpen = false;
let current = 0;
let clock = 0; // the open study's own time
function openCase(i) {
  current = i;
  caseOpen = true;
  $("#case").classList.add("on");
  const { page, frag } = works[i];
  document.body.classList.add("case-open");
  $("#case").classList.toggle("is-dom", !frag); // a page instead of a shader canvas
  $("#case").classList.toggle("is-page", !!page);
  $("#case").classList.toggle("no-controls", works[i].controls === false); // a work can turn the CONTROLS box off
  $("#caseDom").innerHTML = page ? pageFrame(works[i]) : "";
  if (page) {
    // keys pressed inside the frame never reach this page, so Esc and Q are listened for in there too
    const frame = $("#caseDom iframe");
    frame.removeAttribute("tabindex");
    frame.addEventListener("load", () => {
      frame.contentWindow.addEventListener("keydown", onCaseKey);
// while a work is open, the gallery behind it stays where it was
addEventListener("wheel", (e) => caseOpen && e.preventDefault(), { passive: false });
addEventListener("keydown", (e) => caseOpen && [" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"].includes(e.key) && !e.target.closest?.("input") && e.preventDefault());
      frame.contentWindow.focus();
    });
  }
  if (frag) caseView.frag = frag;
  $("#caseDesc").textContent = works[i].desc;
  const { hero } = works[i];
  $("#caseHero").hidden = !hero;
  if (hero) {
    $("#caseHero h2").textContent = hero.title;
    $("#caseHero p").textContent = hero.text;
    $("#caseHero a").textContent = hero.button;
  }
  clock = i * 3;
  history.replaceState(null, "", `#work-${pad(i + 1, 3)}`);
}
function closeCase() {
  caseOpen = false;
  $("#case").classList.remove("on");
  document.body.classList.remove("case-open");
  $("#caseDom").innerHTML = ""; // stops the page that was running in there
  history.replaceState(null, "", location.pathname);
  tiles[current].el.focus({ preventScroll: true });
}
$("#closeCase").addEventListener("click", closeCase);
function onCaseKey(e) {
  if (caseOpen && (e.key === "Escape" || e.key.toLowerCase() === "q")) closeCase();
}
addEventListener("keydown", onCaseKey);
$("#case").addEventListener("pointermove", (e) => {
  if (e.target.closest(".case-panel")) return; // dragging a slider shouldn't drag the study's pointer around
  const r = $("#case").getBoundingClientRect();
  caseView.u.mouse = [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
});

// ---------- controls ----------
const sliders = { intensity: $("#ctlIntensity"), speed: $("#ctlSpeed"), scale: $("#ctlScale") };
function setControl(key, value) {
  caseView.u[key] = value;
  sliders[key].value = value;
  sliders[key].nextElementSibling.textContent = value.toFixed(2);
}
for (const key in sliders) {
  sliders[key].addEventListener("input", () => setControl(key, +sliders[key].value));
  setControl(key, 1);
}
function setPanelClosed(closed) {
  $("#casePanel").classList.toggle("closed", closed);
  $("#panelToggle").textContent = closed ? "[+]" : "[-]";
  $("#panelToggle").setAttribute("aria-expanded", !closed);
}
$("#panelToggle").addEventListener("click", () => setPanelClosed(!$("#casePanel").classList.contains("closed")));
setPanelClosed(matchMedia("(max-width: 760px)").matches); // on phones it would cover half the study, so it starts folded
// Opens the contact page with the study and the visitor's settings already written into the message.
$("#ctlUse").addEventListener("click", (e) => {
  const u = caseView.u;
  const settings = `glow ${u.intensity.toFixed(2)}, speed ${u.speed.toFixed(2)}, size ${u.scale.toFixed(2)}`;
  e.currentTarget.href = `contact.html?about=${encodeURIComponent(`I'd like the "${works[current].title}" effect on my website (${settings}).`)}`;
});

// ---------- loop ----------
let lastNow = performance.now(), lastNear = -1e9;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(100, now - lastNow);
  if (caseOpen) clock += dt / 1000;
  lastNow = now;
  if (caseOpen) {
    if (works[current].frag) {
      caseView.resize();
      caseView.render(clock);
    }
  } else {
    updateRow(dt);
    updateCursor(dt);
    if (now - lastNear > 200) ((lastNear = now), updateNear());
    // the screens only draw while the full-screen view is closed, and only those near the screen
    tiles.forEach(({ view, near }, i) => {
      if (!view || !near) return;
      view.resize();
      view.render(t + i * 3); // offset so they don't all start at the same moment
    });
  }
  // The page stays hidden until the first frames are drawn, so empty black squares never show.
  if (!document.body.classList.contains("ready")) document.body.classList.add("ready");
  requestAnimationFrame(frame);
}

layoutGallery();
document.fonts.ready.then(() => ((linesFor = ""), layoutLines())); // measured once the font has set the text
layoutLines();
// a link to one work (work.html#work-008) opens it, with the gallery behind it already at that work
const startHash = location.hash.match(/work-(\d+)/);
if (startHash && works[+startHash[1] - 1]) {
  showTile(+startHash[1] - 1);
  rowX = rowTarget();
  openCase(+startHash[1] - 1);
}
updateNear();
wireSfx();
requestAnimationFrame(frame);

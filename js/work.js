// Concept work page: a grid of equal square mini screens, each running its live shader study
// (or a whole page of its own, like the solar house, shown in a frame).
// The works themselves are in work/.
// Clicking one opens it full screen (the "case" view); BACK, Esc or Q closes it again.
import { site } from "./content.js";
import { works } from "../work/index.js";
import { audio } from "./audio.js";
import { ShaderView } from "./shaders.js";
import { wireSfx } from "./fx.js";
import { runWorkBoot } from "./work-boot.js";

window.__appStarted = true; // tells js/fallback.js the page loaded fine

const $ = (s) => document.querySelector(s);
const slug = (w) => w.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const pad = (n, k = 2) => String(n).padStart(k, "0");
// a work that is a whole page (work/<name>/index.html) is shown inside a frame
// (the small card uses the work's clean `preview` page when it has one; without one the full page is shrunk to fit)
const pageFrame = (w, card = false) =>
  `<iframe src="work/${(card && w.preview) || w.page}" title="${w.title}" tabindex="-1"${card && !w.preview ? ' class="shrunk"' : ""}></iframe>`;

audio.restore();
$("#audioToggle").addEventListener("click", () => audio.set(!audio.on));
document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = site.name));

// ---------- grid of mini screens ----------
const grid = $("#grid");
const tiles = works.map((w, i) => {
  const b = document.createElement("button");
  b.className = "tile";
  b.dataset.sfx = "";
  b.setAttribute("aria-label", `Open ${w.title}`);
  b.innerHTML = `
    <span class="tile-bar"><span>+--[ <b>${pad(i + 1)}</b> ]</span><i></i><span>[x]+</span></span>
    <span class="tile-screen">${w.page ? pageFrame(w, true) : "<canvas></canvas>"}${w.hero ? '<span class="tile-hero"></span>' : ""}<span class="tile-open">[ OPEN -&gt; ]</span></span>
    <span class="tile-name">${slug(w)}/</span>
    <span class="tile-biz"></span>
    <span class="tile-desc"></span>
    <span class="tile-tech"></span>`;
  // the card reads: who it's for, why it suits them, then what it's built with
  b.querySelector(".tile-biz").textContent = w.business ? `FOR: ${w.business}` : "";
  b.querySelector(".tile-desc").textContent = w.fit || w.desc;
  b.querySelector(".tile-tech").textContent = w.tech?.length ? `BUILT WITH: ${w.tech.join(" / ")}` : "";
  if (w.hero) b.querySelector(".tile-hero").textContent = w.hero.title;
  grid.appendChild(b);
  const view = w.frag ? new ShaderView(b.querySelector("canvas")) : null;
  if (view) view.frag = w.frag;
  b.addEventListener("click", () => openCase(i));
  // each screen reacts to the pointer while it is hovered
  // (a page in a frame gets the pointer passed in, since the small frame itself can't be pointed at;
  //  see work/mirror/script.js)
  const frame = b.querySelector(".tile-screen iframe");
  b.addEventListener("pointermove", (e) => {
    const r = b.querySelector(".tile-screen").getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (view) view.u.mouse = [x, 1 - y];
    frame?.contentWindow?.postMessage({ pointer: [x, y] }, location.origin);
  });
  b.addEventListener("pointerleave", () => frame?.contentWindow?.postMessage({ pointer: null }, location.origin));
  return { view, el: b };
});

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
let lastNow = performance.now();
function frame(now) {
  const t = now / 1000;
  if (caseOpen) clock += Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  if (caseOpen) {
    if (works[current].frag) {
      caseView.resize();
      caseView.render(clock);
    }
  } else {
    // the mini screens only draw while the full-screen view is closed
    tiles.forEach(({ view }, i) => {
      if (!view) return;
      view.resize();
      view.render(t + i * 3); // offset so they don't all start at the same moment
    });
  }
  // The page stays hidden until the first frames are drawn, so empty black squares never show.
  if (!document.body.classList.contains("ready")) document.body.classList.add("ready");
  requestAnimationFrame(frame);
}

const startHash = location.hash.match(/work-(\d+)/);
if (startHash && works[+startHash[1] - 1]) openCase(+startHash[1] - 1);
wireSfx();
requestAnimationFrame(frame);
runWorkBoot();

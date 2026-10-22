// Clay Keys: places the clay keycaps in a pile along the bottom, floats them gently, and presses the matching cap when you
// type that key (or click / tap it).

// [label, the key(s) it answers to, x (share of the width), y (keys up from the bottom), width in keys, tilt].
// The keys are piled like the reference: touching and overlapping, at different angles, Space/Shift/Enter wider.
const KEYS = [
  ["Ctrl", ["Control"], 0.1, 0.35, 1.3, -14],
  ["Esc", ["Escape"], 0.06, 1.25, 1, 10],
  ["Tab", ["Tab"], 0.24, 0.05, 1.3, 8],
  ["Shift", ["Shift"], 0.37, 0.55, 1.6, -4],
  ["S", ["s", "S"], 0.3, 1.45, 1, -12],
  ["K", ["k", "K"], 0.47, 1.35, 1, 6],
  ["Space", [" "], 0.52, -0.1, 2.6, -2],
  ["Alt", ["Alt"], 0.66, 0.85, 1, 12],
  ["Enter", ["Enter"], 0.8, 0.45, 1.6, -10],
  ["Z", ["z", "Z"], 0.9, 1.4, 1, 14],
  ["/", ["/", "?"], 0.97, 0.15, 1, -6],
  // extra keys that fill the gaps on wider screens (laptops and up), so the pile looks just as crowded there
  ["Del", ["Delete", "Backspace"], 0.19, 1.05, 1.3, 9, "wide"],
  ["C", ["c", "C"], 0.62, 0.3, 1, -9, "wide"],
  ["X", ["x", "X"], 0.74, 1.45, 1, 11, "wide"],
  ["V", ["v", "V"], 0.86, 1.0, 1, -7, "wide"],
  ["↑", ["ArrowUp"], 0.015, 0.4, 1, 6, "wide"],
  ["Fn", [], 0.44, 1.5, 1, -10, "wide"],
];

const pile = document.querySelector("[data-pile]");
const preview = document.documentElement.hasAttribute("data-preview");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const caps = KEYS.map(([label, keys, x, y, w, tilt, only], i) => {
  const el = document.createElement("div");
  el.className = "cap" + (label.length === 1 ? " cap--letter" : "") + (only ? " cap--wide" : "");
  el.innerHTML = `<span>${label}</span>`;
  el.style.left = `${x * 100}%`;
  el.style.setProperty("--w", w);
  el.style.setProperty("--r", `${tilt}deg`);
  // on the card the keys sit higher, so the pile fills the square; in the hero a little lower, clear of the words
  el.style.bottom = `calc(var(--key) * ${preview ? y + 0.6 : y * 0.78})`;
  el.style.zIndex = Math.round(10 - y * 3);
  pile.appendChild(el);
  return { el, keys, phase: i * 1.7 };
});

// a key goes down while it's held, and up again
const press = (cap, on) => {
  cap.el.classList.toggle("down", on);
  cap.el.style.setProperty("--press", on ? 1 : 0);
};
const find = (key) => caps.filter((c) => c.keys.includes(key));
addEventListener("keydown", (e) => {
  const hit = find(e.key);
  if (!hit.length) return;
  if (e.key === " " || e.key === "Tab" || e.key === "/") e.preventDefault(); // don't scroll / move focus / open find
  hit.forEach((c) => press(c, true));
});
addEventListener("keyup", (e) => find(e.key).forEach((c) => press(c, false)));
addEventListener("blur", () => caps.forEach((c) => press(c, false)));
caps.forEach((c) => {
  c.el.addEventListener("pointerdown", () => press(c, true));
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => c.el.addEventListener(ev, () => press(c, false)));
});

// gentle floating, each key at its own pace
if (!reduced) {
  const tick = (now) => {
    requestAnimationFrame(tick);
    caps.forEach((c) => c.el.style.setProperty("--float", `${(Math.sin(now / 900 + c.phase) * 4).toFixed(2)}px`));
  };
  requestAnimationFrame(tick);
}

// On the work page's small card the frame can't be clicked, so the work page passes the pointer in; the key under
// it presses, like a hover
addEventListener("message", (e) => {
  if (e.origin !== location.origin || !e.data || !("pointer" in e.data)) return;
  const p = e.data.pointer;
  caps.forEach((c) => {
    if (!p) return press(c, false);
    const r = c.el.getBoundingClientRect();
    const x = p[0] * innerWidth, y = p[1] * innerHeight;
    press(c, x > r.left && x < r.right && y > r.top && y < r.bottom);
  });
});

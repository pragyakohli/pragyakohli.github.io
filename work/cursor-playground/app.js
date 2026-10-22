// Cursor Playground: a folder in the work section with one big smiley mascot in the middle and a trail of small
// smileys that follows the cursor.
//
// The mascot's mood comes from a few inputs, worked out in moodOf():
//   cursor outside the window (or the window lost focus / tab hidden) -> sleeping
//   pointing at (or keyboard-focused on) a link or button, or just used one -> excited
//   no input for IDLE_MS, or the Nap button                               -> sleeping
//   otherwise                                                              -> normal
// Its eyes follow the pointer through CSS variables set in a small animation loop, so following the cursor never
// re-renders React. The trail spawns a smiley each time the cursor has travelled a little way (not on every
// event), batches them into one state update per frame, caps how many exist, and removes each one when its exit
// animation ends. Touch input never leaves a trail and never sends him to sleep for idling (the pointer type of
// each event decides, so a touch laptop used with a mouse still gets both); reduced motion turns the motion off.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import htm from "htm";
import { Mascot, MiniFace, EXPRESSIONS } from "./faces.js";

const html = htm.bind(React.createElement);
const preview = document.documentElement.hasAttribute("data-preview");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const IDLE_MS = 8000; // no input this long -> he falls asleep
const NAP_MS = 4000; // the Nap button
const PULSE_MS = 1200; // excitement after using a button (also how taps show it on touch screens)
const WINK_MS = 900; // how long a wink lasts
const MAX_PARTICLES = 26;
const INTERACTIVE = "a[href], button, [role='button'], [data-cta]";
const TONES = ["lime", "lav", "cream"]; // the trail's colours (balloon gradients in faces.js)
const rand = (a, b) => a + Math.random() * (b - a);

// links and buttons excite him; the mascot itself (a button you press to make him wink) doesn't
const isInteractive = (el) => !!el.closest?.(INTERACTIVE) && !el.closest("[data-mascot]");

function moodOf({ outside, pointing, focused, pulse, idle, nap }) {
  if (outside) return "sleeping";
  if (pointing || focused || pulse) return "excited";
  if (idle || nap) return "sleeping";
  return "normal";
}

// ---------------------------------------------------------------- one trail smiley
const Particle = React.memo(function Particle({ p, onDone }) {
  return html`
    <span
      class="particle"
      style=${{ left: `${p.x}px`, top: `${p.y}px`, "--dx": `${p.dx}px`, "--dy": `${p.dy}px`, "--r": `${p.r}deg`, "--s": p.s, "--life": `${p.life}ms`, "--size": `${p.size}px` }}
      onAnimationEnd=${() => onDone(p.id)}
    >
      <${MiniFace} expr=${p.expr} tone=${p.tone} />
    </span>`;
});

// ---------------------------------------------------------------- the trail: spawning, batching, cleanup
function useTrail(enabled) {
  const [particles, setParticles] = useState([]);
  const pending = useRef([]), raf = useRef(0), nextId = useRef(0);
  const flush = useCallback(() => {
    raf.current = 0;
    const add = pending.current;
    pending.current = [];
    // keep the newest; the oldest drop off first when the cap is reached
    setParticles((list) => [...list, ...add].slice(-MAX_PARTICLES));
  }, []);
  const spawn = useCallback((x, y, burst = false) => {
    if (!enabled) return;
    const big = burst ? rand(34, 52) : rand(22, 40);
    pending.current.push({
      id: nextId.current++,
      x, y,
      expr: EXPRESSIONS[(Math.random() * EXPRESSIONS.length) | 0],
      tone: TONES[(Math.random() * TONES.length) | 0],
      size: big,
      r: rand(-40, 40),
      s: rand(0.85, 1.15),
      // drift away, mostly upward, a little sideways
      dx: burst ? rand(-160, 160) : rand(-26, 26),
      dy: burst ? rand(-170, -40) : rand(-46, -12),
      life: burst ? rand(1100, 1600) : rand(800, 1300),
    });
    if (!raf.current) raf.current = requestAnimationFrame(flush);
  }, [enabled, flush]);
  const remove = useCallback((id) => setParticles((list) => list.filter((p) => p.id !== id)), []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { particles, spawn, remove };
}

// ---------------------------------------------------------------- the eyes follow the pointer
function useLook(eyesRef, headRef, asleep) {
  const target = useRef({ x: 0, y: 0 }), now = useRef({ x: 0, y: 0 }), raf = useRef(0);
  const aimAt = useCallback((clientX, clientY) => {
    const head = headRef.current?.getBoundingClientRect();
    if (!head) return;
    const cx = head.left + head.width / 2, cy = head.top + head.height * 0.45;
    const dx = clientX - cx, dy = clientY - cy, d = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, d / (head.width * 1.2)); // nearer the face, the less the eyes need to move
    target.current = { x: (dx / d) * 10 * reach, y: (dy / d) * 9 * reach };
    if (!raf.current) raf.current = requestAnimationFrame(step);
  }, []);
  const step = useCallback(() => {
    raf.current = 0;
    const t = target.current, c = now.current, k = reducedMotion ? 1 : 0.2;
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    const el = eyesRef.current;
    if (el) {
      el.style.setProperty("--lx", `${c.x.toFixed(2)}px`);
      el.style.setProperty("--ly", `${c.y.toFixed(2)}px`);
    }
    if (Math.abs(t.x - c.x) + Math.abs(t.y - c.y) > 0.05) raf.current = requestAnimationFrame(step);
  }, []);
  // asleep: the eyes drift back to the middle
  useEffect(() => {
    if (!asleep) return;
    target.current = { x: 0, y: 0 };
    if (!raf.current) raf.current = requestAnimationFrame(step);
  }, [asleep]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return aimAt;
}

// ---------------------------------------------------------------- the folder
function Playground() {
  const [outside, setOutside] = useState(preview); // the work-page card starts asleep until it is pointed at
  const [pointing, setPointing] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pulse, setPulse] = useState(false);
  const [idle, setIdle] = useState(false);
  const [nap, setNap] = useState(false);
  const [wink, setWink] = useState(false);
  const mouseSeen = useRef(false);
  const mood = moodOf({ outside, pointing, focused, pulse, idle, nap });

  const eyesRef = useRef(null), headRef = useRef(null), sectionRef = useRef(null);
  const aimAt = useLook(eyesRef, headRef, mood === "sleeping");
  const trailOn = !reducedMotion && !preview;
  const { particles, spawn, remove } = useTrail(!reducedMotion && !preview);

  // timers, kept in refs so every one can be cleared
  const timers = useRef({ idle: 0, nap: 0, pulse: 0, wink: 0, winkAgain: 0 });
  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(timers.current.idle);
    // idling only sends him to sleep for mouse users: on a touch screen he stays awake
    if (mouseSeen.current && !preview) timers.current.idle = setTimeout(() => setIdle(true), IDLE_MS);
  }, []);
  const winkOnce = useCallback(() => {
    setWink(true);
    clearTimeout(timers.current.wink);
    timers.current.wink = setTimeout(() => setWink(false), WINK_MS);
  }, []);
  const excite = useCallback(() => {
    setPulse(true);
    clearTimeout(timers.current.pulse);
    timers.current.pulse = setTimeout(() => setPulse(false), PULSE_MS);
  }, []);

  // window-wide input: where the pointer is, what it is over, whether it has left, activity
  useEffect(() => {
    const onMove = (e) => {
      if (e.pointerType !== "touch") mouseSeen.current = true; // a mouse or pen has been used here
      setOutside(false);
      wake();
      aimAt(e.clientX, e.clientY);
    };
    const onOver = (e) => {
      setOutside(false);
      setPointing(isInteractive(e.target));
    };
    const onOut = (e) => {
      // relatedTarget null: the pointer left the page (or this frame). A finger "leaves" every time it lifts or
      // starts a scroll, so touch pointers never count as leaving.
      if (!e.relatedTarget && e.pointerType !== "touch") {
        setOutside(true);
        setPointing(false);
      }
    };
    const onFocusIn = (e) => setFocused(isInteractive(e.target) && e.target.matches(":focus-visible"));
    const onFocusOut = () => setFocused(false);
    const onKey = () => wake();
    const onDown = (e) => {
      wake();
      if (isInteractive(e.target)) excite(); // taps on touch screens show excitement too
    };
    const onBlur = () => setOutside(true);
    const onFocusWin = () => setOutside(false);
    const onVisible = () => setOutside(document.hidden);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocusWin);
    document.addEventListener("visibilitychange", onVisible);
    wake();
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocusWin);
      document.removeEventListener("visibilitychange", onVisible);
      Object.values(timers.current).forEach(clearTimeout);
    };
  }, []);

  // the work page's small card passes the pointer in (see js/work.js): eyes follow it, and he sleeps when it leaves
  useEffect(() => {
    if (!preview) return;
    const onMsg = (e) => {
      if (e.origin !== location.origin || !("pointer" in (e.data || {}))) return;
      const p = e.data.pointer;
      setOutside(!p);
      if (p) aimAt(p[0] * innerWidth, p[1] * innerHeight);
    };
    addEventListener("message", onMsg);
    return () => removeEventListener("message", onMsg);
  }, []);

  // the trail: a smiley each time the cursor has gone a little way, with a slightly different gap every time
  const last = useRef(null);
  const onSectionMove = useCallback((e) => {
    if (!trailOn || e.pointerType === "touch") return;
    const r = sectionRef.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const l = last.current;
    if (l && Math.hypot(x - l.x, y - l.y) < l.gap) return;
    last.current = { x, y, gap: rand(28, 48) };
    if (l) spawn(x + rand(-6, 6), y + rand(-6, 6));
  }, [trailOn, spawn]);

  const sayHi = () => {
    excite();
    if (reducedMotion) return;
    const r = sectionRef.current.getBoundingClientRect(), h = headRef.current.getBoundingClientRect();
    const cx = h.left + h.width / 2 - r.left, cy = h.top + h.height / 2 - r.top;
    for (let i = 0; i < 12; i++) spawn(cx + rand(-60, 60), cy + rand(-50, 30), true);
  };
  const takeNap = () => {
    setNap(true);
    setPulse(false);
    clearTimeout(timers.current.nap);
    timers.current.nap = setTimeout(() => setNap(false), NAP_MS);
  };
  // the nap wins over the excitement of pressing its own button; a wink only shows over his normal face
  const shown = nap && !outside ? "sleeping" : wink && mood === "normal" ? "winking" : mood;
  // now and then, while he is just watching, he winks on his own
  useEffect(() => {
    if (preview || shown !== "normal") return;
    timers.current.winkAgain = setTimeout(winkOnce, rand(6000, 11000));
    return () => clearTimeout(timers.current.winkAgain);
  }, [shown]);

  const mascot = html`
    <div class="stage" data-state=${shown} ref=${headRef}>
      <${Mascot} state=${shown} eyesRef=${eyesRef} />
    </div>`;
  if (preview) return html`<div class="preview">${mascot}</div>`;

  // no words on the page apart from his state: the buttons are icons, named for screen readers
  return html`
    <section class="panel" data-state=${shown} ref=${sectionRef} onPointerMove=${onSectionMove} aria-label="Cursor playground">
      <button type="button" class="poke" data-mascot onClick=${winkOnce} aria-label="Make him wink">${mascot}</button>
      <p class="status" role="status">${shown}</p>

      <nav class="actions" aria-label="Try him out">
        <button type="button" data-cta onClick=${sayHi} aria-label="Say hi"><${Icon} d=${ICONS.spark} /></button>
        <button type="button" onClick=${takeNap} aria-label="Nap"><${Icon} d=${ICONS.moon} /></button>
        <a href="../../work.html" target="_top" aria-label="Concept work"><${Icon} d=${ICONS.grid} /></a>
        <a href="../../index.html" target="_top" aria-label="Home"><${Icon} d=${ICONS.home} /></a>
      </nav>

      <div class="trail" aria-hidden="true">
        ${particles.map((p) => html`<${Particle} key=${p.id} p=${p} onDone=${remove} />`)}
      </div>
    </section>`;
}

const ICONS = {
  spark: "M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z",
  moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
};
const Icon = ({ d }) => html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d=${d} /></svg>`;

createRoot(document.getElementById("app")).render(html`<${Playground} />`);

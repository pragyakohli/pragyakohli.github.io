// The page on top of the 3D: one path in seven stops, three parts. A scroll, swipe or arrow key moves one stop.
//   1. a dark gradient tunnel (tunnel.js) with the headline in the middle; scrolling travels toward its point of light
//   2. it softens into the reception (scene.js), where the words on the left and the product screen on the right change one stop at a time
//      (Guest Check-in, Guest Requests, Room Status)
//   3. the camera moves up into the light over the desk until it fills the screen: "Book a demo"
// React components written with htm (no build step). The screens are live: statuses can be clicked, and a small
// simulation moves rooms and requests along.
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import htm from "htm";
import { createLobby } from "./scene.js";
import { createTunnel } from "./tunnel.js";

const html = htm.bind(React.createElement);
const preview = document.documentElement.hasAttribute("data-preview");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = matchMedia("(pointer: coarse)").matches; // phones and tablets swipe; everything else scrolls

// ---------------------------------------------------------------- content
const SCREENS = ["checkin", "requests", "rooms"];
const TITLES = { checkin: "Guest Check-in", requests: "Guest Requests", rooms: "Room Status" };
// the words on the left of each screen: a headline, then one line on what it does for the hotel
const HEADLINES = {
  checkin: "Check guests in before they reach the desk.",
  requests: "Every request, from ask to done.",
  rooms: "Know which rooms are ready, right now.",
};
const CAPTIONS = {
  checkin: "Arrivals, rooms and preferences on one screen, so nobody waits at the desk.",
  requests: "Dinner bookings, airport cars and extra pillows, tracked from ask to done.",
  rooms: "Ready, cleaning or in inspection: the front desk always knows which rooms it can give out.",
};

const NEXT = {
  room: { Ready: "Cleaning", Cleaning: "Inspection", Inspection: "Ready" },
  request: { Pending: "Confirmed", Confirmed: "Completed", Completed: "Pending" },
};
const TONE = { Ready: "ok", Completed: "ok", Confirmed: "ok", Cleaning: "busy", Inspection: "wait", Pending: "wait" };

function floorRooms(floor) {
  return ["Ready", "Cleaning", "Ready", "Inspection"].map((status, i) => ({ no: floor * 100 + 1 + i, status }));
}

// ---------------------------------------------------------------- icons (simple strokes)
const ICONS = {
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  door: "M6 3h12v18H6zM15 12h.01",
  bed: "M3 7v12M3 15h18v4M21 19v-5a3 3 0 0 0-3-3h-8v4M7 12.5a1.5 1.5 0 1 0 0-.01",
  dining: "M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-1.6 1.2-2.5 3.5-2.5 7H17v11",
  car: "M5 16h14l-1.6-6H6.6zM7.5 19a1.5 1.5 0 1 0 0-.01M16.5 19a1.5 1.5 0 1 0 0-.01M4 16v2M20 16v2",
  pillow: "M4 8c0-1 1-2 2-2h12c1 0 2 1 2 2v8c0 1-1 2-2 2H6c-1 0-2-1-2-2z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  key: "M15 7a3 3 0 1 0 0 .01M13 9l-9 9v3h3l9-9",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  arrowDown: "M12 5v14M6 13l6 6 6-6",
  arrowUp: "M12 19V5M6 11l6-6 6 6",
  arrowUp: "M12 19V5M6 11l6-6 6 6",
  plus: "M12 5v14M5 12h14",
  tap: "M9 11V5a2 2 0 0 1 4 0v5l4.5.9a2 2 0 0 1 1.6 2.3L18 19H10l-3.5-4.5a1.6 1.6 0 0 1 2.4-2.1L9 13",
};
const Icon = ({ name, size = 16 }) => html`<svg class="ic" width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[name]} /></svg>`;
const Logo = () => html`<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M9 8v8M15 8v8M9 12h6" /></svg>`;

// a status chip that flashes when its value changes
function Chip({ status, onClick, label }) {
  const [flash, setFlash] = useState(0);
  const prev = useRef(status);
  useEffect(() => {
    if (prev.current !== status) setFlash((f) => f + 1);
    prev.current = status;
  }, [status]);
  const cls = `chip ${TONE[status] || ""}${flash ? " flash" : ""}`;
  return onClick
    ? html`<button type="button" key=${flash} class=${cls} onClick=${onClick} aria-label=${`${label}: ${status}. Change status`}>${status}</button>`
    : html`<span key=${flash} class=${cls}>${status}</span>`;
}

// ---------------------------------------------------------------- the panels
function CheckIn({ guest, onCheckIn }) {
  const done = guest.status === "in";
  return html`
    <header class="ph"><h3>Guest Check-in</h3><span class="live"><i></i>Live</span></header>
    <div class="guest">
      <span class="avatar" aria-hidden="true">RM</span>
      <span><b>${guest.name}</b><small>${guest.tier}</small></span>
    </div>
    <dl class="facts">
      <div><dt><${Icon} name="calendar" />Check-in</dt><dd>${guest.time}</dd></div>
      <div><dt><${Icon} name="door" />Room</dt><dd>${guest.room}</dd></div>
      <div><dt><${Icon} name="bed" />Stay</dt><dd>${guest.stay}</dd></div>
    </dl>
    <button type="button" class=${`act${done ? " done" : ""}`} onClick=${onCheckIn}>
      ${done ? html`<span>Checked in</span><${Icon} name="check" />` : html`<span>Check in</span><${Icon} name="arrowRight" />`}
    </button>`;
}

function Requests({ requests, cycle }) {
  return html`
    <header class="ph"><h3>Guest Requests</h3><span class="count">${requests.filter((r) => r.status !== "Completed").length} open</span></header>
    <ul class="rows">
      ${requests.map(
        (r, i) => html`<li key=${r.label}><${Icon} name=${r.icon} /><span class="grow">${r.label}</span><${Chip} status=${r.status} label=${r.label} onClick=${() => cycle(i)} /></li>`
      )}
    </ul>`;
}

function RoomStatus({ rooms, cycle }) {
  return html`
    <header class="ph"><h3>Room Status</h3><span class="count">Floor ${Math.floor(rooms[0].no / 100)}</span></header>
    <ul class="rows">
      ${rooms.slice(0, 4).map(
        (r, i) => html`<li key=${r.no}><${Icon} name=${i === 2 ? "key" : "door"} /><span class="grow">Room ${r.no}</span><${Chip} status=${r.status} label=${`Room ${r.no}`} onClick=${() => cycle(i)} /></li>`
      )}
    </ul>`;
}

// ---------------------------------------------------------------- the path
// The page doesn't scroll. One scroll, swipe or arrow key moves one stop along a path, and the move plays by itself,
// so a hard trackpad flick can't skip screens or stop halfway. Positions are in "steps" (0 = the tunnel's mouth).
const P = {
  textOut: [0.05, 0.45], // the headline fades as the travel starts
  travel: [0.1, 1.6], // down the tunnel, toward the point
  tunnelOut: [1.45, 1.95], // the tunnel gives way to the reception
  enter: [1.3, 2], // the camera arrives in the reception
  first: 2, // the first product screen; one step each
  zoom: [5, 5.9], // up into the light over the desk
  glow: [5.2, 5.85], // the light fills the screen
  end: [5.6, 6], // "Book a demo" appears
};
// where a move can stop: the headline, the three screens, "Book a demo"
const STOPS = [0, 2, 3, 4, 6];
// how long each stretch of the path takes to play (ms): the tunnel and the light are slow, the screens quick
const legTime = (a) => (a === 0 ? 1900 : a === 4 ? 1700 : 480); // a = the stop the stretch starts at
const moveTime = (from, to) => {
  const [a, b] = from < to ? [from, to] : [to, from];
  let ms = 0;
  for (let k = 0; k < STOPS.length - 1; k++) {
    const lo = Math.max(a, STOPS[k]), hi = Math.min(b, STOPS[k + 1]);
    if (hi > lo) ms += legTime(STOPS[k]) * (hi - lo) / (STOPS[k + 1] - STOPS[k]);
  }
  return ms;
};
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const ease = ([a, b], p) => {
  const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- the app
function App({ lobby, tunnel }) {
  const [guest, setGuest] = useState({ name: "Riya Mehta", tier: "VIP Guest", time: "2:00 PM", room: "503", stay: "2 Nights", status: "arriving" });
  const [requests, setRequests] = useState([
    { icon: "dining", label: "Restaurant booking", status: "Confirmed" },
    { icon: "car", label: "Airport transfer", status: "Pending" },
    { icon: "pillow", label: "Extra pillows - 204", status: "Pending" },
    { icon: "clock", label: "Late check-out - 206", status: "Completed" },
  ]);
  const [rooms, setRooms] = useState(() => floorRooms(2));
  // someone using a screen: the simulation waits so it doesn't undo their clicks
  const quietUntil = useRef(0);
  const touched = () => (quietUntil.current = performance.now() + 8000);
  const cycleIn = (set, map) => (i) => {
    touched();
    set((list) => list.map((x, k) => (k === i ? { ...x, status: map[x.status] } : x)));
  };
  const cycleRoom = cycleIn(setRooms, NEXT.room);
  const cycleRequest = cycleIn(setRequests, NEXT.request);

  // the live simulation: every few seconds something moves along. Rooms lean toward Ready so the floor looks healthy.
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => {
      if (performance.now() < quietUntil.current) return;
      const r = Math.random();
      const step = (set, map, skip) =>
        set((list) => {
          const i = (Math.random() * list.length) | 0;
          if (skip(list[i])) return list;
          return list.map((x, k) => (k === i ? { ...x, status: map[x.status] } : x));
        });
      if (r < 0.55) step(setRooms, NEXT.room, (x) => x.status === "Ready" && Math.random() < 0.7);
      else step(setRequests, NEXT.request, (x) => x.status === "Completed" && Math.random() < 0.6);
    }, 2800);
    return () => clearInterval(id);
  }, []);

  // the position on the path drives everything. Fades and the camera are set straight on the page each frame
  // (no re-render); only the screen in view, the stop and the "past the end" flags go through React.
  const [at, setAt] = useState({ i: 0, dir: 0 });
  const [phase, setPhase] = useState("hero"); // hero | screens | end
  const [light, setLight] = useState(false); // the light has filled the screen at the end
  const [stop, setStop] = useState(0);
  const nav = useRef(null);
  useEffect(() => {
    const root = document.documentElement.style;
    let p = 0, target = 0, raf = 0;
    const draw = () => {
      root.setProperty("--text", (1 - ease(P.textOut, p)).toFixed(3));
      root.setProperty("--tunnel", (1 - ease(P.tunnelOut, p)).toFixed(3));
      root.setProperty("--shade", (ease(P.enter, p) * (1 - ease(P.glow, p))).toFixed(3));
      root.setProperty("--glow", ease(P.glow, p).toFixed(3));
      root.setProperty("--end", ease(P.end, p).toFixed(3));
      tunnel.set({ travel: ease(P.travel, p), on: p < P.tunnelOut[1] });
      lobby.setProgress(p < P.zoom[0] ? ease(P.enter, p) : 1 + ease(P.zoom, p));
      const i = Math.max(0, Math.min(SCREENS.length - 1, Math.round(p - P.first)));
      setAt((cur) => (cur.i === i ? cur : { i, dir: i > cur.i ? 1 : -1 }));
      setPhase(p < P.first - 0.3 ? "hero" : p < P.zoom[0] + 0.5 ? "screens" : "end");
      setLight(ease(P.glow, p) > 0.5);
    };
    // play the move from where we are now to stop k (a new move can start halfway through the last one)
    const go = (k) => {
      k = Math.max(0, Math.min(STOPS.length - 1, k));
      target = k;
      setStop(k);
      cancelAnimationFrame(raf);
      const from = p, to = STOPS[k], ms = still ? 0 : moveTime(from, to), t0 = performance.now();
      const tick = (now) => {
        const t = ms ? Math.min(1, (now - t0) / ms) : 1;
        p = from + (to - from) * inOut(t);
        draw();
        raf = t < 1 ? requestAnimationFrame(tick) : 0;
      };
      raf = requestAnimationFrame(tick);
    };
    const step = (d) => {
      if (!document.documentElement.classList.contains("ready")) return; // still loading
      go(target + d);
    };
    nav.current = { go, step };

    // the wheel: one gesture = one stop. A trackpad keeps sending events for a while after a flick, so a new
    // gesture only counts after a short pause.
    let sum = 0, last = 0, armed = true;
    const onWheel = (e) => {
      e.preventDefault();
      const now = performance.now();
      if (now - last > 200) (armed = true), (sum = 0);
      last = now;
      if (!armed || raf) return;
      sum += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      if (Math.abs(sum) > 24) (armed = false), step(Math.sign(sum));
    };
    // a swipe up or down (a tap on a screen is still a tap)
    let y0 = null, x0 = 0;
    const onTouchStart = (e) => ((y0 = e.touches[0].clientY), (x0 = e.touches[0].clientX));
    const onTouchMove = (e) => e.cancelable && e.preventDefault();
    const onTouchEnd = (e) => {
      if (y0 === null) return;
      const dy = y0 - e.changedTouches[0].clientY, dx = x0 - e.changedTouches[0].clientX;
      y0 = null;
      if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) step(Math.sign(dy));
    };
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const onControl = e.target.closest?.("button, a");
      const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, " ": onControl ? 0 : e.shiftKey ? -1 : 1 }[e.key];
      if (e.key === "Home") return e.preventDefault(), go(0);
      if (e.key === "End") return e.preventDefault(), go(STOPS.length - 1);
      if (d) e.preventDefault(), step(d);
    };
    draw();
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("touchstart", onTouchStart, { passive: true });
    addEventListener("touchmove", onTouchMove, { passive: false });
    addEventListener("touchend", onTouchEnd);
    addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("wheel", onWheel);
      removeEventListener("touchstart", onTouchStart);
      removeEventListener("touchmove", onTouchMove);
      removeEventListener("touchend", onTouchEnd);
      removeEventListener("keydown", onKey);
    };
  }, []);
  // phones and tablets centre the words in the space above the product screen, so they need its height
  const viewer = useRef(null);
  useEffect(() => {
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty("--viewer-h", `${viewer.current.offsetHeight}px`));
    ro.observe(viewer.current);
    return () => ro.disconnect();
  }, []);
  const goTo = (k) => nav.current?.go(k);
  const firstScreen = STOPS.indexOf(P.first);

  const PANELS = {
    checkin: html`<${CheckIn} guest=${guest} onCheckIn=${() => (touched(), setGuest((g) => ({ ...g, status: g.status === "in" ? "arriving" : "in" })))} />`,
    requests: html`<${Requests} requests=${requests} cycle=${cycleRequest} />`,
    rooms: html`<${RoomStatus} rooms=${rooms} cycle=${cycleRoom} />`,
  };
  const id = SCREENS[at.i];

  return html`
    <header class=${`nav${light ? " on-light" : ""}`}>
      <a class="brand" href="#" onClick=${(e) => (e.preventDefault(), goTo(0))}><${Logo} />Hostara</a>
      <a class="demo" href="../../contact.html" target="_top">Book a demo <${Icon} name="arrowRight" /></a>
    </header>

    <!-- 1. over the tunnel -->
    <section class="hero" aria-hidden=${phase !== "hero"}>
      <h1>The hotel that runs itself.</h1>
      <p class="sub">One platform for every guest, room and request.</p>
      <a class="btn" href="../../contact.html" target="_top" tabindex=${phase === "hero" ? 0 : -1}>Book a demo <${Icon} name="arrowRight" /></a>
      <button type="button" class="cue" onClick=${() => goTo(firstScreen)} tabindex=${phase === "hero" ? 0 : -1}>${touch ? "Swipe up" : "Scroll"} to enter <${Icon} name="arrowDown" /></button>
    </section>

    <!-- 2. in the reception: the words on the left, one product screen at a time on the right -->
    <div class="shade" aria-hidden="true"></div>
    <section class=${`copy${phase === "screens" ? " show" : ""}`} aria-hidden=${phase !== "screens"}>
      <div key=${at.i} class=${at.dir > 0 ? "from-below" : at.dir < 0 ? "from-above" : ""}>
        <h2>${HEADLINES[id]}</h2>
        <p>${CAPTIONS[id]}</p>
      </div>
    </section>
    <section ref=${viewer} class=${`viewer${phase === "screens" ? " show" : ""}`} aria-label="Product screens" aria-hidden=${phase !== "screens"} inert=${phase !== "screens" ? "" : undefined}>
      <div key=${at.i} class=${`panel${at.dir > 0 ? " from-below" : at.dir < 0 ? " from-above" : ""}`} aria-live="polite" onPointerEnter=${touched}>
        ${PANELS[id]}
      </div>
      <div class="progress-row">
        <div class="steps">
          ${SCREENS.map((s, k) => html`<button key=${s} type="button" aria-label=${TITLES[s]} aria-current=${k === at.i ? "step" : undefined} class=${k === at.i ? "on" : k < at.i ? "done" : ""} onClick=${() => goTo(firstScreen + k)}></button>`)}
        </div>
        <span class="num">${at.i + 1} / ${SCREENS.length}</span>
        <span class="arrows">
          <button type="button" aria-label="Previous" onClick=${() => goTo(stop - 1)}><${Icon} name="arrowUp" /></button>
          <button type="button" aria-label="Next" onClick=${() => goTo(stop + 1)}><${Icon} name="arrowDown" /></button>
        </span>
      </div>
    </section>

    <!-- under the screens: says there is more, and what comes next -->
    <button type="button" class=${`next-cue${phase === "screens" ? " show" : ""}`} onClick=${() => goTo(stop + 1)} tabindex="-1" aria-hidden="true">
      ${touch ? "Swipe up" : "Scroll"} ${at.i < SCREENS.length - 1 ? "for the next screen" : "to book a demo"} <${Icon} name="arrowDown" />
    </button>

    <!-- 3. the light fills the screen -->
    <div class="glow" aria-hidden="true"></div>
    <section class="end" aria-hidden=${phase !== "end"} inert=${phase !== "end" ? "" : undefined}>
      <h2>Ready when your guests are.</h2>
      <a class="btn dark" href="../../contact.html" target="_top">Book a demo <${Icon} name="arrowRight" /></a>
    </section>
`;
}

// ---------------------------------------------------------------- start
const tunnel = createTunnel(document.getElementById("tunnel"));
if (!preview) {
  const lobby = createLobby(document.getElementById("scene"), { preview });
  createRoot(document.getElementById("app")).render(html`<${App} lobby=${lobby} tunnel=${tunnel} />`);
}
window.__appStarted = true;

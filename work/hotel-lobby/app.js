// The page on top of the lobby: nav, the headlines, and the glass product panels
// (Guest Check-in, Guest Requests, Room Status, Staff Tasks, Housekeeping). React components written with htm
// (no build step). On wide screens each panel hangs from a 3D point in the lobby (scene.js) and follows the
// camera; glowing lines link the panels that talk to each other. On narrow screens the panels sit in their slide as cards.
// The page is a column of full screens (an entrance slide, then one per area) that snap as you scroll; the camera
// follows the scroll position.
// The panels are live: statuses can be clicked, and a small simulation moves rooms, tasks and requests along.
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import htm from "htm";
import { createLobby, ORDER } from "./scene.js";

const html = htm.bind(React.createElement);
const preview = document.documentElement.hasAttribute("data-preview");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------- content
// after the entrance and the lobby overview, one slide per product screen
const TITLES = { checkin: "Guest Check-in", requests: "Guest Requests", rooms: "Room Status", housekeeping: "Housekeeping", tasks: "Staff Tasks" };
const SCREENS = ["checkin", "requests", "rooms", "housekeeping", "tasks"];
// the glowing lines between screens: each one to the next, and the last back to the first
const LINKS = SCREENS.map((id, i) => [id, SCREENS[(i + 1) % SCREENS.length]]);
const CAPTIONS = {
  checkin: ["Check guests in from anywhere in the lobby.", "Arrivals, rooms and preferences on one screen, so nobody waits at the desk."],
  requests: ["Every request answered before it's asked twice.", "Reservations, transfers and small comforts, tracked from ask to done."],
  rooms: ["Every room's status, the second it changes.", "Ready, cleaning or in inspection: the front desk always knows which rooms it can give."],
  housekeeping: ["Know which rooms are ready, floor by floor.", "Cleaning and inspection progress for every floor, without a single phone call."],
  tasks: ["Small fixes, handled before guests notice.", "Maintenance and restocking land with the right person, with the room attached."],
};
// which panels show on each slide: none at the entrance, all in the lobby, then one each
const FOCUS = { intro: [], lobby: null, ...Object.fromEntries(SCREENS.map((id) => [id, [id]])) };
// narrow screens: each product slide holds its own panel as a card
const STACK = Object.fromEntries(SCREENS.map((id) => [id, [id]]));

const NEXT = {
  room: { Ready: "Cleaning", Cleaning: "Inspection", Inspection: "Ready" },
  task: { Pending: "In progress", "In progress": "Completed", Completed: "Pending" },
  request: { Pending: "Confirmed", Confirmed: "Completed", Completed: "Pending" },
};
const TONE = { Ready: "ok", Completed: "ok", Confirmed: "ok", Cleaning: "busy", "In progress": "busy", Inspection: "wait", Pending: "wait" };

const OTHER_READY = 5; // ready rooms on the floor besides the five shown
const FLOOR_SIZE = 12;
function floorRooms(floor) {
  const seed = { 2: ["Ready", "Cleaning", "Inspection", "Ready", "Ready"], 3: ["Cleaning", "Ready", "Ready", "Inspection", "Cleaning"], 4: ["Ready", "Ready", "Cleaning", "Ready", "Inspection"] }[floor];
  return seed.map((status, i) => ({ no: floor * 100 + 1 + i, status }));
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
  wrench: "M14.5 6.5a4 4 0 0 0-5 5L3.5 17.5l3 3 6-6a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z",
  drop: "M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z",
  bottle: "M10 2h4v4l2 3v12H8V9l2-3z",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z",
  check: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6",
  key: "M15 7a3 3 0 1 0 0 .01M13 9l-9 9v3h3l9-9",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  arrowDown: "M12 5v14M6 13l6 6 6-6",
  chevron: "M6 9l6 6 6-6",
  plus: "M12 5v14M5 12h14",
};
const Icon = ({ name, size = 16 }) => html`<svg class="ic" width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[name]} /></svg>`;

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
    <header class="ph"><h3>Guest Requests</h3><${Icon} name="chevron" /></header>
    <ul class="rows">
      ${requests.map(
        (r, i) => html`<li key=${r.label}><${Icon} name=${r.icon} /><span class="grow">${r.label}</span><${Chip} status=${r.status} label=${r.label} onClick=${() => cycle(i)} /></li>`
      )}
    </ul>`;
}

function RoomStatus({ rooms, cycle }) {
  return html`
    <header class="ph"><h3>Room Status</h3></header>
    <ul class="rows">
      ${rooms.slice(0, 4).map(
        (r, i) => html`<li key=${r.no}><${Icon} name=${i === 2 ? "key" : "door"} /><span class="grow">${r.no}</span><${Chip} status=${r.status} label=${`Room ${r.no}`} onClick=${() => cycle(i)} /></li>`
      )}
    </ul>`;
}

function StaffTasks({ tasks, cycle, open, toggleOpen }) {
  const shown = tasks.map((t, i) => ({ ...t, i })).filter((t) => !open || t.status !== "Completed");
  return html`
    <header class="ph"><h3>Staff Tasks</h3><button type="button" class="pick" onClick=${toggleOpen}>${open ? "Open" : "Today"}<${Icon} name="chevron" size=${12} /></button></header>
    <ul class="rows">
      ${shown.map(
        (t) => html`<li key=${t.label}><${Icon} name=${t.icon} /><span class="grow">${t.label}</span><${Chip} status=${t.status} label=${t.label} onClick=${() => cycle(t.i)} /></li>`
      )}
    </ul>`;
}

function Housekeeping({ floor, rooms, nextFloor, cycle }) {
  const ready = OTHER_READY + rooms.filter((r) => r.status === "Ready").length;
  return html`
    <header class="ph"><h3>Housekeeping</h3><button type="button" class="pick" onClick=${nextFloor}>Floor ${floor}<${Icon} name="chevron" size=${12} /></button></header>
    <div class="progress">
      <p><b>${ready}/${FLOOR_SIZE}</b> Rooms ready</p>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax=${FLOOR_SIZE} aria-valuenow=${ready}><i style=${{ width: `${(ready / FLOOR_SIZE) * 100}%` }}></i></div>
    </div>
    <ul class="rows">
      ${rooms.slice(1).map(
        (r, k) => html`<li key=${r.no}><${Icon} name="check" /><span class="grow">${r.no}</span><${Chip} status=${r.status} label=${`Room ${r.no}`} onClick=${() => cycle(k + 1)} /></li>`
      )}
    </ul>`;
}

// ---------------------------------------------------------------- the app
function useWide() {
  const q = "(min-width: 900px)";
  const [wide, setWide] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q), on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

function App({ lobby }) {
  const wide = useWide();
  const [section, setSection] = useState("intro");
  const [guest, setGuest] = useState({ name: "Riya Mehta", tier: "VIP Guest", time: "2:00 PM", room: "503", stay: "2 Nights", status: "arriving" });
  const [requests, setRequests] = useState([
    { icon: "dining", label: "Restaurant reservation", status: "Confirmed" },
    { icon: "car", label: "Airport transfer", status: "Pending" },
    { icon: "pillow", label: "Extra pillows", status: "Completed" },
    { icon: "clock", label: "Late check-out", status: "Pending" },
  ]);
  const [floor, setFloor] = useState(2);
  const [rooms, setRooms] = useState(() => floorRooms(2));
  const [tasks, setTasks] = useState([
    { icon: "wrench", label: "Fix AC - Room 311", status: "Pending" },
    { icon: "drop", label: "Leak in bathroom - 204", status: "In progress" },
    { icon: "bottle", label: "Restock minibar - 502", status: "Completed" },
    { icon: "bulb", label: "Replace bulb - Lobby", status: "Pending" },
  ]);
  const [openOnly, setOpenOnly] = useState(false);

  const cycleIn = (set, map) => (i) => set((list) => list.map((x, k) => (k === i ? { ...x, status: map[x.status] } : x)));
  const cycleRoom = cycleIn(setRooms, NEXT.room);
  const cycleTask = cycleIn(setTasks, NEXT.task);
  const cycleRequest = cycleIn(setRequests, NEXT.request);

  // the live simulation: every few seconds something moves along
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => {
      const r = Math.random();
      if (r < 0.45) {
        setRooms((list) => {
          // any room moves on a step (ready rooms get checked out of and need cleaning), so the mix stays lively
          const pick = (Math.random() * list.length) | 0;
          return list.map((x, i) => (i === pick ? { ...x, status: NEXT.room[x.status] } : x));
        });
      } else if (r < 0.75) {
        setTasks((list) => {
          const i = (Math.random() * list.length) | 0;
          return list.map((x, k) => (k === i ? { ...x, status: NEXT.task[x.status] } : x));
        });
      } else {
        setRequests((list) => {
          const i = (Math.random() * list.length) | 0;
          return list.map((x, k) => (k === i ? { ...x, status: NEXT.request[x.status] } : x));
        });
      }
    }, 2600);
    return () => clearInterval(id);
  }, []);

  // the scroll drives everything: which screen we are on (in screens, fractional between two), the camera, the
  // dark veil over the entrance
  const slideRefs = useRef([]);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const tops = slideRefs.current.map((el) => (el ? el.offsetTop : 0)), y = scrollY;
      let i = 0;
      while (i < tops.length - 1 && y >= tops[i + 1]) i++;
      const span = i < tops.length - 1 ? tops[i + 1] - tops[i] : 1;
      const p = Math.min(tops.length - 1, i + Math.max(0, Math.min(1, (y - tops[i]) / span)));
      lobby.setProgress(p);
      const root = document.documentElement.style;
      root.setProperty("--intro", Math.max(0, 1 - p).toFixed(3));
      setSection(ORDER[Math.round(p)]);
    };
    const onScroll = () => raf || (raf = requestAnimationFrame(read));
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => (removeEventListener("scroll", onScroll), removeEventListener("resize", onScroll));
  }, [wide]);
  // wide screens: a slow, eased glide from one screen to the next. One wheel or trackpad flick, arrow key,
  // Page Up / Down or Space moves exactly one screen; the rest of that gesture is ignored while it glides.
  // Narrow screens keep the phone's own scrolling.
  const glide = useRef({ busy: false, quietUntil: 0, raf: 0 });
  const slideTo = (i) => {
    const el = slideRefs.current[Math.max(0, Math.min(ORDER.length - 1, i))];
    if (!el) return;
    const from = scrollY, to = el.offsetTop, g = glide.current;
    cancelAnimationFrame(g.raf);
    if (still || !wide || Math.abs(to - from) < 2) return scrollTo(0, to);
    const ms = SLIDE_MS + Math.min(600, Math.abs(to - from) / innerHeight * 120); // a little longer for far jumps
    const t0 = performance.now();
    g.busy = true;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in-out
      scrollTo(0, from + (to - from) * e);
      if (t < 1) g.raf = requestAnimationFrame(step);
      else {
        g.busy = false;
        g.quietUntil = performance.now() + 320; // swallow the tail of a trackpad's momentum
      }
    };
    g.raf = requestAnimationFrame(step);
  };
  const here = () => {
    const y = scrollY + innerHeight / 2;
    let i = 0;
    slideRefs.current.forEach((el, k) => el && el.offsetTop <= y && (i = k));
    return i;
  };
  const goTo = (id) => slideTo(ORDER.indexOf(id));
  useEffect(() => {
    if (!wide || still) return;
    const g = glide.current;
    const move = (dir) => {
      if (g.busy || performance.now() < g.quietUntil || document.documentElement.classList.contains("locked")) return;
      slideTo(here() + dir);
    };
    const onWheel = (e) => {
      if (e.ctrlKey) return; // pinch zoom
      e.preventDefault();
      if (Math.abs(e.deltaY) < 4) return;
      if (g.busy) return void (g.quietUntil = performance.now() + 320);
      move(e.deltaY > 0 ? 1 : -1);
    };
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea, select")) return;
      const k = e.key;
      const dir = k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey) ? 1 : k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey) ? -1 : 0;
      if (k === "Home" || k === "End") {
        e.preventDefault();
        return slideTo(k === "Home" ? 0 : ORDER.length - 1);
      }
      if (!dir || (k === " " && e.target.closest?.("button, a"))) return;
      e.preventDefault();
      move(dir);
    };
    // dragging the scroll bar can stop between screens: settle onto the nearest one, slowly
    let settle = 0;
    const onScroll = () => {
      if (g.busy) return;
      clearTimeout(settle);
      settle = setTimeout(() => !g.busy && Math.abs(scrollY - slideRefs.current[here()].offsetTop) > 2 && slideTo(here()), 220);
    };
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("keydown", onKey);
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      removeEventListener("scroll", onScroll);
      clearTimeout(settle);
    };
  }, [wide]);

  // each slide's words rise in as it arrives
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("in", e.isIntersecting)), { threshold: 0.45 });
    slideRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [wide]);

  // wide screens: every frame, put each panel where its 3D point is, and draw the lines between them
  const panelRefs = useRef({});
  const sectionRef = useRef(section);
  sectionRef.current = section;
  const lineRefs = useRef([]);
  useEffect(() => {
    if (!wide) return;
    // every screen is linked to the next, round in a loop, so the lobby view shows them all working together
    const pts = {}, cur = {};
    let alive = true;
    lobby.onFrame(() => {
      if (!alive) return;
      const k = Math.max(0.74, Math.min(1.1, innerWidth / 1672)); // the layer scales with the screen (designed at 1672 px)
      const solo = sectionRef.current !== "lobby" && sectionRef.current !== "intro";
      for (const [id, el] of Object.entries(panelRefs.current)) {
        if (!el) continue;
        let x, y, s;
        if (solo) {
          // a product slide: its one screen sits flat and large, right of the words
          x = innerWidth * 0.66;
          y = innerHeight * 0.54;
          s = 1.35 * k;
          el.style.visibility = "visible";
        } else {
          // the lobby: every screen hangs from its spot in the room and follows the camera
          const p = lobby.project(lobby.anchors[id]);
          s = Math.max(0.8, Math.min(1.18, PANEL_DEPTH[id] / p.dist)) * k;
          x = Math.min(p.x, innerWidth - EDGE - (el.offsetWidth * s) / 2); // clear of the right edge
          y = Math.min(p.y, innerHeight - (el.offsetHeight * s) / 2 - 16); // and of the bottom edge
          el.style.visibility = p.visible ? "visible" : "hidden";
        }
        // glide to the new place rather than jump
        const c = (cur[id] ||= { x, y, s }), t = still ? 1 : 0.14;
        c.x += (x - c.x) * t;
        c.y += (y - c.y) * t;
        c.s += (s - c.s) * t;
        el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${c.s.toFixed(3)})`;
        pts[id] = el.getBoundingClientRect();
      }
      LINKS.forEach(([a, b], i) => {
        const A = pts[a], B = pts[b], g = lineRefs.current[i];
        if (!A || !B || !g) return;
        // leave A from the side facing B and arrive at the side of B facing A, curving out from each
        const ax = A.left + A.width / 2, ay = A.top + A.height / 2, bx = B.left + B.width / 2, by = B.top + B.height / 2;
        const dx = bx - ax, dy = by - ay, across = Math.abs(dx) > Math.abs(dy) * 0.8;
        const sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1;
        const x1 = across ? (sx > 0 ? A.right : A.left) - sx * 4 : ax, y1 = across ? ay : (sy > 0 ? A.bottom : A.top) - sy * 4;
        const x2 = across ? (sx > 0 ? B.left : B.right) + sx * 4 : bx, y2 = across ? by : (sy > 0 ? B.top : B.bottom) + sy * 4;
        const bend = Math.max(40, Math.hypot(x2 - x1, y2 - y1) * 0.4);
        const d = across
          ? `M${x1},${y1} C${x1 + sx * bend},${y1} ${x2 - sx * bend},${y2} ${x2},${y2}`
          : `M${x1},${y1} C${x1},${y1 + sy * bend} ${x2},${y2 - sy * bend} ${x2},${y2}`;
        g.querySelectorAll("path").forEach((p) => p.setAttribute("d", d));
        const [c1, c2] = g.querySelectorAll("circle");
        c1.setAttribute("cx", x1); c1.setAttribute("cy", y1);
        c2.setAttribute("cx", x2); c2.setAttribute("cy", y2);
      });
    });
    return () => (alive = false);
  }, [wide]);

  const focus = FOCUS[section];
  const dim = (id) => (focus && !focus.includes(id) ? " dim" : "");
  // the menu (screens narrower than the nav links): a full-screen sheet; the page behind can't scroll while it's open
  const [menu, setMenu] = useState(false);
  const firstLink = useRef(null);
  useEffect(() => {
    document.documentElement.classList.toggle("locked", menu);
    if (!menu) return;
    firstLink.current?.focus();
    const onKey = (e) => e.key === "Escape" && setMenu(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [menu]);

  // phones: the lobby slide shows every screen as a swipeable row of previews; the dots follow the swipe
  const [peek, setPeek] = useState(0);
  const onStrip = (e) => {
    const el = e.currentTarget, card = el.querySelector(".peek");
    if (card) setPeek(Math.round(el.scrollLeft / (card.offsetWidth + 14)));
  };

  const PANELS = {
    checkin: html`<${CheckIn} guest=${guest} onCheckIn=${() => setGuest((g) => ({ ...g, status: g.status === "in" ? "arriving" : "in" }))} />`,
    requests: html`<${Requests} requests=${requests} cycle=${cycleRequest} />`,
    rooms: html`<${RoomStatus} rooms=${rooms} cycle=${cycleRoom} />`,
    tasks: html`<${StaffTasks} tasks=${tasks} cycle=${cycleTask} open=${openOnly} toggleOpen=${() => setOpenOnly((o) => !o)} />`,
    housekeeping: html`<${Housekeeping} floor=${floor} rooms=${rooms} cycle=${cycleRoom} nextFloor=${() => {
      const f = floor === 4 ? 2 : floor + 1;
      setFloor(f);
      setRooms(floorRooms(f));
    }} />`,
  };
  const panel = (id, floating) => html`
    <section key=${id} class=${`panel p-${id}${floating ? dim(id) : ""}`} ref=${floating ? (el) => (panelRefs.current[id] = el) : undefined} aria-label=${id}>
      <div class="glass">${PANELS[id]}</div>
    </section>`;
  const slide = (id, i, body) => html`
    <section key=${id} class=${`slide s-${id}${i === 0 ? " in" : ""}`} ref=${(el) => (slideRefs.current[i] = el)} aria-label=${id}>
      ${body}
      ${!wide && STACK[id] && html`<div class="slide-panels">${STACK[id].map((p) => panel(p, false))}</div>`}
    </section>`;

  return html`
    <div class="veil" aria-hidden="true"></div>
    <header class="nav">
      <a class="brand" href="#" onClick=${(e) => (e.preventDefault(), goTo("intro"))}>THREE</a>
      <nav aria-label="Main"><a href="#">Product</a><a href="#">Solutions</a><a href="#">Customers</a><a href="#">About</a></nav>
      <a class="demo" href="../../contact.html" target="_top">Book a demo <${Icon} name="arrowRight" /></a>
      <button type="button" class="menu-btn" aria-label="Menu" aria-expanded=${menu} onClick=${() => setMenu(true)}><i></i><i></i></button>
    </header>
    ${menu && html`
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <button type="button" class="close" aria-label="Close menu" onClick=${() => setMenu(false)}><${Icon} name="plus" size=${22} /></button>
        <nav aria-label="Main">
          ${["Product", "Solutions", "Customers", "About"].map((t, i) => html`<a key=${t} href="#" ref=${i === 0 ? firstLink : undefined} onClick=${() => setMenu(false)}>${t}</a>`)}
        </nav>
        <a class="demo big" href="../../contact.html" target="_top">Book a demo <${Icon} name="arrowRight" /></a>
      </div>`}

    <main class="slides">
      ${slide("intro", 0, html`
        <div class="slide-copy intro-copy">
          <h1>Step inside<br />the hotel that never stops.</h1>
          <p class="sub">Behind every calm lobby are a thousand small moments. This is where they come together.</p>
        </div>
        <button type="button" class="cue" onClick=${() => goTo("lobby")}><span>Scroll to enter</span><i></i></button>`)}
      ${slide("lobby", 1, html`
        <div class="slide-copy">
          <h2 class="display">A better hotel starts behind the scenes.</h2>
          <p class="sub">One connected platform for every person who makes a hotel run.</p>
          <button type="button" class="explore" onClick=${() => goTo("checkin")}>Explore the experience <${Icon} name="arrowDown" /></button>
        </div>
        ${!wide && html`
          <div class="overview">
            <div class="strip" onScroll=${onStrip}>
              <div class="track">
                ${SCREENS.map((id) => html`
                  <button type="button" key=${id} class=${`peek p-${id}`} onClick=${() => goTo(id)} aria-label=${`Open ${TITLES[id]}`}>
                    <div class="glass" ref=${(el) => el && el.setAttribute("inert", "")}>${PANELS[id]}</div>
                  </button>`)}
              </div>
            </div>
            <div class="dots" aria-hidden="true">${SCREENS.map((id, k) => html`<i key=${id} class=${k === peek ? "on" : ""}></i>`)}</div>
          </div>`}`)}
      ${SCREENS.map((id, k) => slide(id, k + 2, html`
        <div class="slide-copy">
          <h2>${CAPTIONS[id][0]}</h2>
          <p class="sub">${CAPTIONS[id][1]}</p>
        </div>`))}
    </main>

    ${wide && html`
      <svg class="links" aria-hidden="true">
        <defs>
          <linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#b79cff" /><stop offset="1" stop-color="#8a6bff" /></linearGradient>
          <filter id="lglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>
        </defs>
        ${LINKS.map((pair, i) => html`
          <g key=${i} ref=${(el) => (lineRefs.current[i] = el)} class=${focus && !pair.every((x) => focus.includes(x)) ? "dim" : ""}>
            <path class="halo" /><path class="line" /><path class="pulse" />
            <circle r="3.5" /><circle r="3.5" />
          </g>`)}
      </svg>
      <div class="panels float">${Object.keys(PANELS).map((id) => panel(id, true))}</div>`}`;
}
// how far each panel is from the lobby camera (scene.js PANEL_SPOTS), to scale it as the camera moves
const SLIDE_MS = 850; // how long one screen-to-screen glide takes
const EDGE = 24; // px kept free along the right edge on wide screens
const PANEL_DEPTH = { checkin: 11, requests: 13, rooms: 12, tasks: 7, housekeeping: 7.5 };

// ---------------------------------------------------------------- start
const lobby = createLobby(document.getElementById("scene"), { preview });
if (!preview) createRoot(document.getElementById("app")).render(html`<${App} lobby=${lobby} />`);
window.__appStarted = true;

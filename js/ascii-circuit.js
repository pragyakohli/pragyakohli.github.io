// Draws the circuit lines of an <svg class="tech-circuit"> as ASCII characters:  - | +  for the
// lines,  O  for the end nodes and  *  for the moving pulse.
// home.js still builds the lines as SVG paths and switches them on with the "on" class. The SVG
// itself is hidden (css) and this reads it every frame, so nothing else has to know about it.
import { FONT } from "./ascii.js";

const CW = 8, CH = 14; // character grid, in CSS pixels

// "M0 120 H300 V40 H520" -> the list of grid cells the line passes through, in drawing order.
function cellsOf(d) {
  const cells = [];
  let x = 0, y = 0;
  for (const [, cmd, a, b] of d.matchAll(/([MHV])([-\d.]+)(?: ([-\d.]+))?/g)) {
    const nx = cmd === "V" ? x : +a;
    const ny = cmd === "M" ? +b : cmd === "V" ? +a : y;
    if (cmd !== "M") {
      const c0 = Math.round(x / CW), r0 = Math.round(y / CH);
      const dc = Math.round(nx / CW) - c0, dr = Math.round(ny / CH) - r0;
      if (cells.length) cells[cells.length - 1].ch = "+"; // the line turns here
      for (let i = cells.length ? 1 : 0; i <= Math.max(Math.abs(dc), Math.abs(dr)); i++)
        cells.push({ c: c0 + Math.sign(dc) * i, r: r0 + Math.sign(dr) * i, ch: cmd === "H" ? "-" : "|" });
    }
    x = nx;
    y = ny;
  }
  return cells;
}

function read(el) {
  const core = el.classList.contains("core-node");
  const deco = el.classList.contains("deco");
  const pulse = el.querySelector(".pulse");
  const circle = el.querySelector("circle");
  return {
    core,
    cells: core ? [] : cellsOf(el.querySelector(".trace").getAttribute("d")),
    at: core ? [+circle.getAttribute("cx"), +circle.getAttribute("cy")] : null,
    node: !core && !!circle,
    color: deco ? "#b3b5b6" : "#8d8f91",
    drawIn: deco ? 1.4 : 0.7, // seconds to draw the whole line
    loop: parseFloat(pulse?.style.getPropertyValue("--d")) || 4,
    delay: parseFloat(pulse?.style.getPropertyValue("--dl")) || 0,
    p: 0, // how much of the line is drawn, 0-1
  };
}

export function asciiCircuit(svg) {
  const canvas = document.createElement("canvas");
  canvas.className = "tech-circuit";
  svg.after(canvas);
  const g = canvas.getContext("2d");
  const host = svg.parentElement;
  const state = new WeakMap(); // one entry per <g>; rebuilt layouts bring new elements
  let last = performance.now();

  const put = (ch, c, r, color) => {
    g.clearRect(c * CW - CW / 2, r * CH - CH / 2, CW, CH);
    g.fillStyle = color;
    g.fillText(ch, c * CW, r * CH);
  };

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (host.hidden) return;

    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.font = `${CH}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";

    const instant = host.classList.contains("instant");
    const red = getComputedStyle(host).getPropertyValue("--accent-line") || "#c4573c"; // the pulses: deep coral
    const pulses = [];
    let core = null;
    for (const el of svg.children) {
      let s = state.get(el);
      if (!s) state.set(el, (s = read(el)));
      const on = el.classList.contains("on");
      s.p = instant ? +on : on ? Math.min(1, s.p + dt / s.drawIn) : Math.max(0, s.p - dt / 0.3);
      if (!s.p) continue;

      if (s.core) {
        core = s;
        continue;
      }
      const n = Math.ceil(s.p * s.cells.length);
      g.fillStyle = s.color;
      for (let i = 0; i < n; i++) g.fillText(s.cells[i].ch, s.cells[i].c * CW, s.cells[i].r * CH);
      if (s.p >= 1) pulses.push(s);
    }
    // pulses and nodes go on top of every line
    for (const s of pulses) {
      const n = s.cells.length;
      const head = Math.floor((((now / 1000 + s.delay) / s.loop) % 1) * n);
      for (let k = 0; k < 3 && head + k < n; k++) put("*", s.cells[head + k].c, s.cells[head + k].r, red);
      if (s.node) put("O", s.cells[n - 1].c, s.cells[n - 1].r, "#4d4f52");
    }
    if (core) {
      // the node left where the 3D core was
      g.clearRect(core.at[0] - 4 * CW, core.at[1] - CH / 2, 8 * CW, CH);
      g.fillStyle = red;
      g.fillText(Math.floor(now / 600) % 2 ? "(( @ ))" : "(@)", core.at[0], core.at[1]);
    }
  }
  requestAnimationFrame(frame);
}

// Redraws the intro's decorative SVG shapes (circles, triangles, hexagons) as ASCII line art.

const COLS = 60, ROWS = 30, VIEW = 240; // character grid laid over the SVG's 240-unit viewBox

// Every shape in the SVG as a list of [x, y] points.
function outlines(svg) {
  const out = [];
  for (const el of svg.children) {
    const n = (k) => +el.getAttribute(k) || 0;
    if (el.tagName === "circle") {
      out.push(Array.from({ length: 73 }, (_, i) => [n("r") * Math.cos((i / 72) * Math.PI * 2), n("r") * Math.sin((i / 72) * Math.PI * 2)]));
    } else if (el.tagName === "polygon") {
      const p = el.getAttribute("points").trim().split(/\s+/).map((s) => s.split(",").map(Number));
      out.push([...p, p[0]]);
    } else if (el.tagName === "line") {
      out.push([[n("x1"), n("y1")], [n("x2"), n("y2")]]);
    } else if (el.tagName === "rect") {
      // the only rect is a centred square turned 45 degrees: a diamond
      const d = n("width") / Math.SQRT2;
      out.push([[0, -d], [d, 0], [0, d], [-d, 0], [0, -d]]);
    }
  }
  return out;
}

function draw(shapes, angle = 0) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(" "));
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (const pts of shapes) {
    const P = pts.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]);
    for (let i = 1; i < P.length; i++) {
      const [x0, y0] = P[i - 1], [x1, y1] = P[i];
      // the stroke's direction picks the character
      const a = ((Math.atan2(y1 - y0, x1 - x0) / Math.PI) * 8 + 16) % 8;
      const ch = a < 1 || a >= 7 ? "-" : a < 3 ? "\\" : a < 5 ? "|" : "/";
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (let s = 0; s <= steps; s++) {
        const c = Math.floor(((x0 + ((x1 - x0) * s) / steps + VIEW / 2) / VIEW) * COLS);
        const r = Math.floor(((y0 + ((y1 - y0) * s) / steps + VIEW / 2) / VIEW) * ROWS);
        if (grid[r]?.[c] !== undefined) grid[r][c] = ch;
      }
    }
  }
  return grid.map((r) => r.join("")).join("\n");
}

// Swaps every <svg class="geo"> for a <pre> holding the same drawing in characters.
export function asciiGeo(root = document) {
  root.querySelectorAll("svg.geo").forEach((svg) => {
    const shapes = outlines(svg);
    const pre = document.createElement("pre");
    pre.className = svg.getAttribute("class");
    pre.textContent = draw(shapes);
    svg.replaceWith(pre);
    if (!pre.classList.contains("spin")) return;
    // the spinning one is redrawn at a new angle instead of rotating the text itself
    let a = 0;
    const timer = setInterval(() => {
      if (!pre.isConnected) return clearInterval(timer);
      pre.textContent = draw(shapes, (a += 0.035));
    }, 100);
  });
}

// The services cards: each shows a simple shape made of tiny digits, in the style of num.png (black digits, a few lime,
// dark on the outlines, light and sparse inside), and the shape keeps moving:
//   Payments - a bank card that sways, with an arrow sending off to the right, again and again
//   Savings  - a stack of coins that grows one coin at a time, then scatters and starts again
//   Spending - a ring chart that fills up segment by segment, then scatters and starts again
// Wherever the shape moves on, its digits break away and drift left on thin trails; where it arrives, new digits fly in
// and settle. How: each frame the shape is drawn small into a hidden "mask" canvas, one pixel per digit cell, each part
// in its own colour (PARTS), and every cell inside shows a digit styled by its part.

(() => {
  const INK = "#0b0b0c", LIME = "#9b1fe8"; // neon purple, a shade deeper for the tiny digits
  // the colours parts are drawn in on the mask: [r, g, b, style]; style 1 = plain, 2 = dense, 3 = lime
  const PARTS = [null, [255, 0, 0, 1], [255, 0, 255, 1], [0, 0, 255, 2], [0, 255, 0, 3]];
  const col = (k) => `rgb(${PARTS[k][0]},${PARTS[k][1]},${PARTS[k][2]})`;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // each shape draws itself into the mask at time t; u = the size of the square it lives in, (cx, cy) its middle
  const SHAPES = {
    payments(m, t, u, cx, cy) {
      const sway = Math.sin(t * 1.3) * u * 0.025, w = u * 0.56, h = u * 0.36, x = cx - u * 0.36 + sway, y = cy - h / 2 - u * 0.02;
      m.fillStyle = col(1);
      m.beginPath();
      m.roundRect(x, y, w, h, u * 0.04); // the card
      m.fill();
      m.fillStyle = col(3);
      m.fillRect(x, y + h * 0.2, w, h * 0.17); // its stripe
      m.fillStyle = col(4);
      m.beginPath();
      m.roundRect(x + w * 0.1, y + h * 0.52, w * 0.18, h * 0.24, u * 0.012); // the chip
      m.fill();
      // the arrow, sliding out to the right and starting again
      const k = (t * 0.55) % 1, ax = x + w + u * 0.06 + k * u * 0.14, ay = y + h / 2;
      m.strokeStyle = col(2);
      m.lineWidth = u * 0.045;
      m.lineCap = m.lineJoin = "round";
      m.beginPath();
      m.moveTo(ax, ay);
      m.lineTo(ax + u * 0.16, ay);
      m.moveTo(ax + u * 0.1, ay - u * 0.06);
      m.lineTo(ax + u * 0.16, ay);
      m.lineTo(ax + u * 0.1, ay + u * 0.06);
      m.stroke();
    },
    savings(m, t, u, cx, cy) {
      // one more coin every so often, up to seven; the newest drops in from above and is lime
      const MAX = 7, step = 0.9, cyc = t / step, n = 1 + (Math.floor(cyc) % (MAX + 1)), drop = Math.min(1, (cyc % 1) * 2.2);
      if (n > MAX) return; // a beat with no coins: they've all scattered
      const cw = u * 0.42, ch = u * 0.075, base = cy + u * 0.3;
      for (let i = 0; i < n; i++) {
        const newest = i === n - 1, fall = newest ? (1 - drop) * (1 - drop) * u * 0.35 : 0, y = base - i * ch - fall;
        m.fillStyle = col(newest ? 4 : i % 2 ? 1 : 2);
        m.beginPath();
        m.ellipse(cx, y, cw / 2, ch * 0.75, 0, 0, Math.PI); // the side
        m.lineTo(cx - cw / 2, y - ch);
        m.ellipse(cx, y - ch, cw / 2, ch * 0.75, 0, Math.PI, 0, true);
        m.closePath();
        m.fill();
        m.fillStyle = col(newest ? 4 : 3);
        m.beginPath();
        m.ellipse(cx, y - ch, cw / 2, ch * 0.75, 0, 0, Math.PI * 2); // the top
        m.fill();
      }
    },
    spending(m, t, u, cx, cy) {
      // a ring that fills clockwise in three segments (one lime), holds, then empties at once and refills
      const p = Math.min(1, ((t * 0.28) % 1.3)), R = u * 0.32, r = u * 0.19;
      const segs = [[0, 0.45, 1], [0.47, 0.72, 3], [0.74, 1, 4]];
      for (const [a, b, part] of segs) {
        if (p <= a) break;
        const s = -Math.PI / 2 + a * Math.PI * 2, e = -Math.PI / 2 + Math.min(p, b) * Math.PI * 2;
        m.fillStyle = col(part);
        m.beginPath();
        m.arc(cx, cy, R, s, e);
        m.arc(cx, cy, r, e, s, true);
        m.closePath();
        m.fill();
      }
    },
  };

  const cards = [...document.querySelectorAll(".card canvas[data-shape]")].map((canvas) => {
    const ctx = canvas.getContext("2d"), mask = document.createElement("canvas");
    return { canvas, ctx, mask, mctx: mask.getContext("2d", { willReadFrequently: true }), shape: SHAPES[canvas.dataset.shape], t: Math.random() * 3, on: true };
  });
  // ?preview (the small tile on the work page) hides the cards, so there's nothing to animate
  if (!cards.length || document.documentElement.hasAttribute("data-preview")) return;

  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const digit = () => String(Math.floor(rand() * 10));

  function size(cd) {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = cd.canvas.clientWidth, H = cd.canvas.clientHeight;
    cd.canvas.width = Math.round(W * dpr);
    cd.canvas.height = Math.round(H * dpr);
    cd.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cd.W = W;
    cd.H = H;
    cd.c = Math.max(5, W / 64); // one digit cell, in px
    cd.gw = Math.ceil(W / cd.c);
    cd.gh = Math.ceil(H / cd.c);
    cd.mask.width = cd.gw;
    cd.mask.height = cd.gh;
    const N = cd.gw * cd.gh;
    cd.cls = new Uint8Array(N);
    cd.was = new Uint8Array(N);
    cd.ox = new Float32Array(N);
    cd.oy = new Float32Array(N);
    cd.keep = Float32Array.from({ length: N }, rand);
    cd.big = Float32Array.from({ length: N }, rand);
    cd.digits = Array.from({ length: N }, digit);
    cd.free = [];
  }

  function step(cd, dt) {
    cd.t += dt;
    const { gw, gh, mctx: m } = cd, N = gw * gh;
    if (!N) return; // the card isn't laid out (hidden): an empty mask can't be read
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.clearRect(0, 0, gw, gh);
    cd.shape(m, cd.t, Math.min(gw, gh) * 1.25, gw / 2, gh / 2);
    const d = m.getImageData(0, 0, gw, gh).data;
    const settle = Math.exp(-dt * 7);
    for (let i = 0; i < N; i++) {
      let k = 0;
      if (d[i * 4 + 3] > 100) {
        let bd = Infinity;
        for (let p = 1; p < PARTS.length; p++) {
          const dr = d[i * 4] - PARTS[p][0], dg = d[i * 4 + 1] - PARTS[p][1], db = d[i * 4 + 2] - PARTS[p][2];
          const dd = dr * dr + dg * dg + db * db;
          if (dd < bd) { bd = dd; k = p; }
        }
      }
      const was = cd.was[i];
      if (k && !was) { cd.ox[i] = (rand() - 0.5) * 2; cd.oy[i] = (rand() - 0.5) * 1.4; } // arriving: flies in and settles
      if (!k && was && rand() < 0.35) breakAway(cd, i, 10); // the shape moved on: the digit is left behind
      if (k && i % gw > 0 && !cd.cls[i - 1] && rand() < dt * 0.12) breakAway(cd, i, 25); // a trickle off the back
      cd.cls[i] = k;
      cd.was[i] = k;
      cd.ox[i] *= settle;
      cd.oy[i] *= settle;
      if (rand() < dt * 0.5) cd.digits[i] = digit(); // the numbers keep ticking over
    }
    for (const p of cd.free) {
      p.x += p.vx * dt;
      p.vx *= Math.exp(-dt * 0.5);
      p.life -= p.fade * dt;
    }
    cd.free = cd.free.filter((p) => p.life > 0 && p.x > -20);
  }

  function breakAway(cd, i, push) {
    if (cd.free.length > 140) return;
    const x = ((i % cd.gw) + 0.5) * cd.c, y = (Math.floor(i / cd.gw) + 0.5) * cd.c;
    cd.free.push({
      x, y, vx: -(push + rand() * 60) * (cd.c / 6), life: 1, fade: 0.35 + rand() * 0.5, d: cd.digits[i],
      lime: PARTS[cd.cls[i]]?.[3] === 3 || rand() < 0.05, trail: rand() < 0.45 ? (3 + rand() * 12) * cd.c : 0,
    });
  }

  function draw(cd) {
    const { ctx, gw, gh, c, cls } = cd, N = gw * gh;
    ctx.clearRect(0, 0, cd.W, cd.H);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // the trails
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.75;
    for (const p of cd.free) {
      if (!p.trail) continue;
      ctx.globalAlpha = p.life * 0.22;
      ctx.beginPath();
      ctx.moveTo(p.x - c * 0.8, p.y);
      ctx.lineTo(p.x - c * 0.8 - p.trail * (1.2 - p.life * 0.4), p.y);
      ctx.stroke();
    }
    // the shape: small digits, then a few big bold ones in the dense parts
    for (const pass of [0, 1]) {
      ctx.font = `${pass ? 700 : 500} ${c * (pass ? 2.1 : 1.15)}px "JetBrains Mono", monospace`;
      for (let i = 0; i < N; i++) {
        const k = cls[i];
        if (!k) continue;
        const style = PARTS[k][3], isBig = style === 2 && cd.big[i] < 0.06;
        if (isBig !== !!pass) continue;
        const edge = cls[i - 1] !== k || cls[i + 1] !== k || cls[i - gw] !== k || cls[i + gw] !== k;
        const keep = cd.keep[i];
        const a = pass ? 0.9 : style === 3 ? (edge || keep > 0.3 ? 0.95 : 0) : style === 2 ? (edge ? 0.95 : keep < 0.3 ? 0 : 0.4 + keep * 0.5)
          : edge ? 0.95 : keep < 0.8 ? 0 : 0.12 + (keep - 0.8) * 1.6; // plain: dark outline, mostly white inside
        if (!a) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = style === 3 ? LIME : INK;
        ctx.fillText(cd.digits[i], ((i % gw) + 0.5 + cd.ox[i]) * c, (Math.floor(i / gw) + 0.5 + cd.oy[i]) * c);
      }
    }
    // the digits that broke away
    ctx.font = `500 ${c * 1.05}px "JetBrains Mono", monospace`;
    for (const p of cd.free) {
      ctx.globalAlpha = Math.min(1, p.life * 1.4) * 0.8;
      ctx.fillStyle = p.lime ? LIME : INK;
      ctx.fillText(p.d, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  // each card only animates while it's on screen
  const io = new IntersectionObserver((es) => es.forEach((e) => (cards.find((cd) => cd.canvas === e.target).on = e.isIntersecting)));
  cards.forEach((cd) => { size(cd); io.observe(cd.canvas); step(cd, 0); cd.was.set(cd.cls); draw(cd); });
  let lastW = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === lastW) return;
    lastW = innerWidth;
    cards.forEach((cd) => { size(cd); step(cd, 0); draw(cd); });
  });
  if (document.fonts) document.fonts.ready.then(() => cards.forEach(draw));
  if (reduced) {
    // still: each shape shown whole
    cards.forEach((cd) => { cd.t = cd.shape === SHAPES.savings ? 5.9 : 3.4; step(cd, 0); draw(cd); });
    return;
  }
  let then = performance.now();
  (function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - then) / 1000);
    then = now;
    for (const cd of cards) if (cd.on) { step(cd, dt); draw(cd); }
  })(then);
})();

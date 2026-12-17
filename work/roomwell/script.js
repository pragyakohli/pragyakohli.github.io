// Roomwell (index.html, style.css): a one-screen hero. Counts tonight's occupancy up, filling the ring; the page
// gets .in, which brings in the chip and the pointer. With reduced motion it shows the final
// figures at once. ?preview: the headline scaled to fit the small card on the work page.
(() => {
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // the small card: the headline is laid out at 560 x 480 (style.css) and scaled to fit
  if ("preview" in root.dataset) {
    const fit = () => root.style.setProperty("--fit", Math.min(innerWidth / 560, innerHeight / 480).toFixed(4));
    fit();
    addEventListener("resize", fit);
  }

  const OCC = 94, ROOMS = 154; // 154 of 164 rooms
  function setOcc(k) {
    $("#occPct").textContent = Math.round(OCC * k);
    $("#occRooms").textContent = Math.round(ROOMS * k);
    $("#occBar").style.strokeDashoffset = (100 - OCC * k).toFixed(2); // the ring fills (pathLength is 100)
  }

  document.body.classList.add("in");
  if (reduced) return setOcc(1);
  const t0 = performance.now(), dur = 1800;
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    setOcc(1 - Math.pow(1 - p, 3)); // eases out, like a gauge settling
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
})();

// The screens after the hero (index.html, .more): starts each section's animation as it comes into view, turns the
// 3D carousel (by scrolling through its pinned section on wide screens, by dragging or swiping anywhere, or with
// the arrows and dots). Not run on the small ?preview card.
(() => {
  if ("preview" in document.documentElement.dataset) return;
  const $ = (s) => document.querySelector(s);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // the logo bar gets a frosted backing once the page has scrolled
  const nav = $(".nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // staggered pieces: the bookings, the phone's notifications, the end card's letters
  document.querySelectorAll(".bk").forEach((el, i) => el.style.setProperty("--i", i % 4));
  document.querySelectorAll(".notes li").forEach((el, i) => el.style.setProperty("--i", i));
  const name = $("#outroName");
  name.innerHTML = [...name.textContent].map((ch, i) => `<span aria-hidden="true" style="--i:${i}">${ch}</span>`).join("");

  // each section starts as it comes into view
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
    }),
    { threshold: 0.2 },
  );
  document.querySelectorAll(".more section").forEach((s) => io.observe(s));

  // ---------- the carousel ----------
  const product = $("#product"), stage = $("#ringStage"), pin = product.querySelector(".product-pin");
  const cards = [...document.querySelectorAll(".screen")];
  const dots = [...document.querySelectorAll("#ringDots button")];
  const STEP = 360 / cards.length; // degrees between the screens
  let theta = 0, drag = 0; // where the ring is, and how far it has been dragged on top of the scroll
  const pinned = () => getComputedStyle(pin).position === "sticky";
  // how far the page has scrolled through the pinned section, 0..1
  function scrollProgress() {
    const r = product.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
  }
  const target = () => (pinned() ? scrollProgress() * STEP * (cards.length - 1) : 0) + drag;

  // Places every screen from its angle on the ring: the one in front flat and sharp, the others to the sides,
  // further back, turned toward the middle and dimmed.
  function place() {
    const small = innerWidth <= 640;
    const S = small ? 190 : 330, D = small ? 170 : 260;
    cards.forEach((el, i) => {
      const a = (((i * STEP - theta) % 360) + 540) % 360 - 180; // -180..180, 0 = in front
      const s = Math.sin((a * Math.PI) / 180), c = Math.cos((a * Math.PI) / 180);
      const away = Math.min(1, Math.abs(a) / STEP);
      el.style.transform = `translate3d(${(s * S).toFixed(1)}px, 0, ${((c - 1) * D).toFixed(1)}px) rotateY(${(-a * 0.42).toFixed(1)}deg)`;
      el.style.opacity = (1 - 0.5 * away).toFixed(3);
      el.style.filter = away > 0.05 ? `saturate(${(1 - 0.4 * away).toFixed(2)})` : "";
      el.style.zIndex = String(100 - Math.round(Math.abs(a)));
      el.setAttribute("aria-hidden", away > 0.5 ? "true" : "false");
    });
    const k = ((Math.round(theta / STEP) % cards.length) + cards.length) % cards.length;
    dots.forEach((d, i) => d.classList.toggle("on", i === k));
  }

  // dragging or swiping turns the ring; letting go settles on the nearest screen
  let dragFrom = null;
  stage.addEventListener("pointerdown", (e) => {
    dragFrom = { x: e.clientX, drag, id: e.pointerId };
    stage.classList.add("dragging");
  });
  addEventListener("pointermove", (e) => {
    if (!dragFrom || e.pointerId !== dragFrom.id) return;
    drag = dragFrom.drag - (e.clientX - dragFrom.x) * 0.35;
  });
  const endDrag = () => {
    if (!dragFrom) return;
    dragFrom = null;
    stage.classList.remove("dragging");
    const base = target() - drag;
    drag = Math.round((base + drag) / STEP) * STEP - base; // settle on the nearest screen
  };
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);

  // the arrows and dots: on wide screens they scroll the page to that screen, elsewhere they turn the ring
  function goTo(k) {
    const n = cards.length, now = Math.round(target() / STEP);
    if (pinned()) {
      drag = 0;
      const idx = ((k % n) + n) % n;
      const top = product.getBoundingClientRect().top + scrollY;
      return scrollTo({ top: top + (idx / (n - 1)) * (product.offsetHeight - innerHeight), behavior: reduced ? "auto" : "smooth" });
    }
    let d = (((k - now) % n) + n) % n; // the short way round
    if (d > n / 2) d -= n;
    drag += (now + d) * STEP - target();
  }
  $("#ringPrev").addEventListener("click", () => goTo(Math.round(target() / STEP) - 1));
  $("#ringNext").addEventListener("click", () => goTo(Math.round(target() / STEP) + 1));
  dots.forEach((d, i) => d.addEventListener("click", () => goTo(i)));

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(100, now - last);
    last = now;
    const to = target();
    theta = reduced || dragFrom ? to : theta + (to - theta) * (1 - Math.exp(-dt / 110));
    place();
    requestAnimationFrame(frame);
  }
  place();
  requestAnimationFrame(frame);
})();

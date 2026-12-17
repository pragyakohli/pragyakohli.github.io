// The home page's background scene, shown as ASCII: a person coding at a desk. They type, now and then
// reach for their coffee, and sometimes glance up at the viewer. On scroll the camera swoops over
// their shoulder into the laptop screen, which glows white - and white is "no character" - so the
// view dissolves into the page.
// three.js renders it small and off screen; the page canvas gets the characters.
import * as THREE from "three";
import { AsciiView } from "./ascii.js";

// White means "no character" in the ASCII view, so the scene is dark shapes on white.
const BG = 0xffffff;
const INK = "#6a6c80", PAGE = "#f4f1de"; // character colour and the page colour behind them

// Where the desk sits in the world (right of centre, so the hero text on the left stays clear),
// and how far it is turned: seen from the side, a little over the shoulder so the screen shows.
const DESK_AT = [1.9, -1.05, 0], DESK_TURN = 0.45;
const HOME_CAM = [1.05, 0.3, 2.45], HOME_LOOK = [1.2, -0.3, 0];

// Timing (seconds): a sip of coffee every SIP_EVERY, a glance at the viewer every GLANCE_EVERY.
const SIP_EVERY = 11, SIP_LEN = 3.4;
const GLANCE_EVERY = 13, GLANCE_LEN = 2.4;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WHITE = new THREE.Color(0xffffff);

export function createScene(canvas) {
  const ascii = new AsciiView(canvas, { ink: INK, bg: PAGE, cell: 10 }); // small characters: more detail in the figure
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 6, 16);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8d8f, 1.3));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(4, 7, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6);
  rim.position.set(-5, 2, -4);
  scene.add(rim);

  const mat = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8 });
  const M = {
    skin: mat(0xa3a5a7),
    shirt: mat(0x4b4d50),
    pants: mat(0x36383a),
    hair: mat(0x1f2021),
    desk: mat(0xb4b6b8),
    chair: mat(0xc4c6c8),
    laptop: mat(0x77797b),
    mug: mat(0x55575a),
    // a dark editor with light code, so it shows up as characters; it lights up white during the dive
    screen: new THREE.MeshBasicMaterial({ color: 0x2a2b2d }),
    code: new THREE.MeshBasicMaterial({ color: 0xe2e3e4 }),
  };

  // Everything lives in `desk` space: the person sits facing +x, their right hand side is +z.
  const desk = new THREE.Group();
  desk.position.fromArray(DESK_AT);
  desk.rotation.y = DESK_TURN;
  scene.add(desk);
  const box = (w, h, d, m, x, y, z, parent = desk) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    parent.add(b);
    return b;
  };

  // --- furniture -------------------------------------------------------------
  box(0.85, 0.05, 1.15, M.desk, 0.3, 0.75, 0); // desk top
  for (const [x, z] of [[-0.08, -0.53], [-0.08, 0.53], [0.68, -0.53], [0.68, 0.53]]) box(0.05, 0.73, 0.05, M.desk, x, 0.365, z);
  box(0.5, 0.06, 0.5, M.chair, -0.5, 0.45, 0); // seat
  box(0.06, 0.6, 0.5, M.chair, -0.78, 0.8, 0); // back
  box(0.06, 0.42, 0.06, M.chair, -0.5, 0.21, 0); // stem
  box(0.5, 0.04, 0.08, M.chair, -0.5, 0.02, 0); // base
  box(0.08, 0.04, 0.5, M.chair, -0.5, 0.02, 0);

  // laptop: base on the desk, lid hinged at the far edge and tilted back a little
  box(0.34, 0.02, 0.5, M.laptop, 0.12, 0.785, 0);
  const lid = new THREE.Group();
  lid.position.set(0.29, 0.795, 0);
  lid.rotation.z = -0.22; // tilt the top away from the person
  desk.add(lid);
  box(0.02, 0.34, 0.5, M.laptop, 0.01, 0.17, 0, lid);
  const screen = box(0.002, 0.3, 0.46, M.screen, -0.001, 0.17, 0, lid);
  // lines of "code" on the screen, written out as the person types
  const codeLines = [];
  for (let i = 0; i < 9; i++) {
    const line = box(0.003, 0.014, 1, M.code, -0.003, 0.29 - i * 0.028, 0, lid);
    line.userData = { width: 0.08 + ((i * 37) % 23) / 70, indent: ((i * 5) % 3) * 0.04 };
    codeLines.push(line);
  }

  // coffee mug to the person's right
  const mug = new THREE.Group();
  const MUG_REST = V(0.08, 0.84, 0.42);
  mug.position.copy(MUG_REST);
  desk.add(mug);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.11, 14), M.mug);
  mug.add(cup);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), M.mug);
  handle.position.set(-0.05, 0, 0);
  mug.add(handle);

  // --- the person, built from "bones" placed between joint points every frame ---
  const UP = V(0, 1, 0);
  function bone(r, m, rz = r) {
    const g = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), m);
    g.userData = { r, rz };
    desk.add(g);
    return g;
  }
  function place(b, A, B) {
    const d = B.clone().sub(A);
    b.position.copy(A).addScaledVector(d, 0.5);
    b.quaternion.setFromUnitVectors(UP, d.clone().normalize());
    b.scale.set(b.userData.r, d.length(), b.userData.rz);
  }
  function joint(r, m) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m);
    desk.add(s);
    return s;
  }
  // Two-bone IK: the elbow (or knee) between root S and end T, bending towards `pole`.
  function bend(S, T, l1, l2, pole) {
    const d = Math.min(T.distanceTo(S), l1 + l2 - 0.001);
    const dir = T.clone().sub(S).normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const n = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return S.clone().addScaledVector(dir, a).addScaledVector(n, h);
  }

  const torso = bone(0.12, M.shirt, 0.19);
  const neck = bone(0.045, M.skin);
  const head = new THREE.Group();
  desk.add(head);
  head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 2), M.skin));
  const hair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 2), M.hair);
  hair.scale.set(1.02, 0.95, 0.95);
  hair.position.set(0, 0.02, -0.035); // covers the top and back; the face (+z of the head) stays bare
  head.add(hair);
  const bun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), M.hair);
  bun.position.set(0, 0.08, -0.14);
  head.add(bun);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.04), M.skin);
  nose.position.set(0, -0.01, 0.13);
  head.add(nose);

  const arms = [-1, 1].map((side) => ({
    side,
    upper: bone(0.05, M.shirt),
    lower: bone(0.042, M.shirt),
    elbow: joint(0.05, M.shirt),
    hand: joint(0.045, M.skin),
  }));
  const legs = [-1, 1].map((side) => ({
    side,
    thigh: bone(0.075, M.pants),
    shin: bone(0.06, M.pants),
    knee: joint(0.07, M.pants),
    foot: box(0.2, 0.06, 0.09, M.pants, 0, 0, 0),
  }));
  const shoulders = joint(0.1, M.shirt);
  shoulders.scale.set(0.9, 0.7, 2.1);

  // --- camera + the dive into the screen ---------------------------------------
  let fly = 0; // 0 = normal view, 1 = inside the laptop screen
  let flyAnim = null; // { from, to, start, ms, resolve }
  let baseFov = 50;
  // The view is pulled back and shifted per screen shape (see resize) so the figure never sits on
  // the headline: beside it on wide screens, under it on phones and tablets. The dive eases it back.
  let shift = { w: 1, h: 1, x: 0, y: 0 }; // view offset in CSS pixels
  const lookHome = V(...HOME_LOOK);
  const lookAt = V(0, 0, 0);
  // home -> behind and above -> over the right shoulder -> right up against the screen
  desk.updateMatrixWorld(true);
  const screenMid = screen.getWorldPosition(V(0, 0, 0));
  const dive = new THREE.CatmullRomCurve3([
    V(...HOME_CAM),
    desk.localToWorld(V(-0.9, 1.75, 0.6)), // behind and above the person
    desk.localToWorld(V(-0.15, 1.6, 0.28)), // over the right shoulder, clear of the head
    screenMid.clone().lerp(desk.localToWorld(V(-0.2, 1.05, 0)), 0.12),
  ]);

  function resize() {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    ascii.layout();
    renderer.setSize(ascii.srcW, ascii.srcH, false);
    camera.aspect = w / h;
    // phones and portrait tablets: a wider view, moved so the figure sits under the text
    const phone = w < 700, portrait = h > w;
    if (phone && h < 740) [baseFov, shift] = [102, { x: 0.3, y: -0.2 }]; // short phones: less room under the text
    else if (phone) [baseFov, shift] = [88, { x: 0.3, y: -0.15 }];
    else if (portrait) [baseFov, shift] = [80, { x: 0.13, y: -0.17 }];
    else {
      // landscape: the narrower the window, the more the view pulls back and moves right, so the
      // figure stays clear of the text on the left (4:3 screens need the most room)
      const t = Math.min(1, Math.max(0, (w / h - 1.33) / 0.27));
      [baseFov, shift] = [66 - 12 * t, { x: -0.09 + 0.06 * t, y: 0 }];
    }
    shift = { w, h, x: w * shift.x, y: h * shift.y };
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();

  // --- pose for time t --------------------------------------------------------
  const camLocal = V(0, 0, 0);
  function pose(t) {
    const breathe = Math.sin(t * 1.6) * 0.008;
    const lean = 0.2 + Math.sin(t * 0.37) * 0.03;
    const hips = V(-0.47, 0.53, 0);
    const neckBase = hips.clone().add(V(Math.sin(lean) * 0.56, Math.cos(lean) * 0.56 + breathe, 0));
    place(torso, hips, neckBase);
    shoulders.position.copy(neckBase).add(V(-0.01, -0.06, 0));
    shoulders.rotation.z = -lean;

    // sip: reach for the mug, lift it to the mouth, tip it, put it back
    const sp = ((t + 6) % SIP_EVERY) / SIP_LEN;
    let reach = 0, lift = 0, tip = 0;
    if (sp < 1) {
      reach = ss(0, 0.15, sp) * (1 - ss(0.85, 1, sp));
      lift = ss(0.18, 0.4, sp) * (1 - ss(0.66, 0.85, sp));
      tip = ss(0.4, 0.5, sp) * (1 - ss(0.58, 0.66, sp));
    }
    // glance up at the viewer now and then
    const gp = ((t + 2) % GLANCE_EVERY) / GLANCE_LEN;
    const glance = gp < 1 ? ss(0, 0.2, gp) * (1 - ss(0.8, 1, gp)) : 0;

    const headPos = neckBase.clone().add(V(0.06 + lift * 0.02, 0.19, 0));
    place(neck, neckBase, headPos);
    head.position.copy(headPos);
    head.position.y += Math.sin(t * 3.1) * 0.006 * (1 - glance); // small nod to the typing rhythm
    // look at the screen, or at the camera while glancing
    desk.worldToLocal(camLocal.copy(camera.position));
    const lookScreen = V(0.3, 0.92 + lift * 0.25, 0);
    const look = lookScreen.lerp(camLocal, glance * 0.85);
    head.lookAt(desk.localToWorld(look));

    const mouth = headPos.clone().add(V(0.15, -0.07, 0.05));
    const mugHeld = MUG_REST.clone().lerp(mouth, lift);
    mug.position.copy(mugHeld);
    mug.rotation.z = -tip * 0.9;

    for (const a of arms) {
      const S = neckBase.clone().add(V(-0.02, -0.07, a.side * 0.2));
      // typing: each hand taps its own rhythm on the keyboard
      const tap = Math.max(0, Math.sin(t * 17 + a.side * 1.9)) * Math.max(0, Math.sin(t * 2.3 + a.side));
      let T = V(0.06 + Math.sin(t * 5 + a.side) * 0.015, 0.83 + tap * 0.03, a.side * 0.11);
      if (a.side > 0) T.lerp(mugHeld.clone().add(V(-0.07, 0.01, 0)), reach);
      const E = bend(S, T, 0.3, 0.29, V(-0.5, -1, a.side * 0.7));
      place(a.upper, S, E);
      place(a.lower, E, T);
      a.elbow.position.copy(E);
      a.hand.position.copy(T);
    }
    for (const l of legs) {
      const H = hips.clone().add(V(0.02, 0, l.side * 0.11));
      const F = V(0.02 + Math.sin(t * 0.8 + l.side) * 0.02, 0.06, l.side * 0.15); // feet fidget a little
      const K = bend(H, F, 0.46, 0.5, V(1, 0.6, l.side * 0.1));
      place(l.thigh, H, K);
      place(l.shin, K, F);
      l.knee.position.copy(K);
      l.foot.position.copy(F).add(V(0.07, -0.02, 0));
    }

    // code appears line by line while typing, then the screen clears and starts again.
    // Near the end of the dive the lines go, so only the blank white screen fills the view.
    const written = (t * 1.3) % (codeLines.length + 3);
    codeLines.forEach((line, i) => {
      const w = line.userData.width * Math.min(1, Math.max(0, written - i));
      line.visible = w > 0.001 && fly < 0.8;
      line.scale.z = Math.max(0.001, w);
      line.position.z = 0.2 - line.userData.indent - w / 2;
    });
  }

  // --- loop -------------------------------------------------------------------
  const clock = new THREE.Clock();
  function frame() {
    if (ascii.stale) resize(); // the web font arrived: the character grid changed
    const t = clock.getElapsedTime();

    if (flyAnim) {
      const p = Math.min(1, (performance.now() - flyAnim.start) / flyAnim.ms);
      fly = flyAnim.from + (flyAnim.to - flyAnim.from) * easeInOut(p);
      if (p >= 1) {
        const done = flyAnim.resolve;
        flyAnim = null;
        done();
      }
    }
    const f = easeInOut(fly);
    camera.position.copy(dive.getPoint(f));
    lookAt.copy(lookHome).lerp(screenMid, ss(0, 0.6, f));
    camera.fov = baseFov - 12 * f;
    const k = 1 - ss(0, 0.5, f); // back to the centred view as the camera dives in
    camera.setViewOffset(shift.w, shift.h, shift.x * k, shift.y * k, shift.w, shift.h);
    camera.updateProjectionMatrix();
    camera.lookAt(lookAt);
    // the last part of the dive fades the room away so only the white screen is left
    const fade = ss(0.55, 0.95, f);
    M.screen.color.setHex(0x2a2b2d).lerp(WHITE, ss(0.3, 0.7, f));
    scene.fog.near = 6 * (1 - fade) + 0.01;
    scene.fog.far = 16 * (1 - fade) + 0.4;

    pose(t);

    // fully dived in nothing is visible, so skip drawing until we fly back out
    if (!(fly >= 1 && !flyAnim)) {
      renderer.render(scene, camera);
      ascii.draw(renderer.domElement);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    // Animate the dive in (to = 1) or back out (to = 0). Resolves when finished.
    flyTo(to, ms = 1400) {
      return new Promise((resolve) => {
        if (flyAnim) flyAnim.resolve();
        flyAnim = { from: fly, to, start: performance.now(), ms, resolve };
      });
    },
  };
}

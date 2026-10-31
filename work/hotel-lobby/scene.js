// The hotel lobby in 3D: a warm, polished marble lobby at night built from simple shapes. A reflective floor, a
// curved marble reception desk ringed with light, a backlit wood-slat wall, marble columns washed by uplights,
// curved balconies with light lines rising behind, indoor trees, a lounge with lamps and a luggage cart. No people:
// the lobby is empty and still. Bloom makes the light strips glow.
//
// createLobby(canvas) returns:
//   anchors        - named 3D points the glass panels hang from (placed so the panels land where the reference
//                    image has them when the camera is in the lobby view)
//   project(p)     - where a 3D point is on screen: { x, y, dist, visible }
//   setSection(id) - glide the camera to one of SECTIONS
//   setProgress(p) - scroll position in screens (0 = the entrance, 1 = the lobby, ...): the camera follows ORDER
//   onFrame(fn)    - fn() runs after every frame, so the panels can follow the camera
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// camera poses: where it stands and what it looks at
export const SECTIONS = {
  intro: { pos: [0.4, 3.6, 25], look: [0.6, 3.4, -5] }, // the entrance: far back, before stepping in
  lobby: { pos: [0.2, 1.5, 12], look: [0.2, 4.25, -5] }, // the desk along the bottom, the tall wall above
  // one per product screen: the part of the lobby it belongs to, kept to the right of the words
  checkin: { pos: [-1.4, 2.2, 7.2], look: [-2.2, 2.4, -4] }, // the desk
  requests: { pos: [2.6, 2.4, 5], look: [4.6, 2.8, -6] }, // the cart and the concierge corner
  rooms: { pos: [1.2, 3.2, 9], look: [5.5, 5.5, -10] }, // up toward the floors of rooms
  housekeeping: { pos: [2.6, 2.3, 9.5], look: [6.6, 2.3, -2.5] },
  tasks: { pos: [-1.6, 2.2, 8], look: [-4.2, 1.4, -1] }, // the lounge
  book: { pos: [0.3, 3.5, -1.6], look: [0.3, 4.1, -8] }, // the end: right up into the light over the desk
};
// upright screens (phones, tablets held upright): the words sit at the top and the card at the bottom, so each pose
// looks straight at its part of the lobby, which then shows in the band between them
const PORTRAIT = {
  intro: { pos: [0.4, 3.8, 30], look: [0.4, 3.2, -5] },
  lobby: { pos: [0.3, 1.8, 14], look: [0.3, 0.72, -6] },
  checkin: { pos: [0.2, 2.3, 4.5], look: [0.2, 1.7, -6.4] }, // the desk
  requests: { pos: [2.6, 2.1, 2.5], look: [4.4, 1.3, -4.5] }, // the luggage cart
  rooms: { pos: [3.4, 2.2, 1.5], look: [9.5, 8, -16] }, // up at the balconies
  housekeeping: { pos: [4.2, 2.2, 3.5], look: [8, 2.2, -4.5] }, // the tree and the column by the floors
  tasks: { pos: [-3.6, 1.9, 5.5], look: [-8.4, 0.9, -2] }, // the lounge
  book: { pos: [0.3, 3.5, -1.6], look: [0.3, 4.1, -8] },
};
// the page's path: arriving from the tunnel (intro -> lobby), the product screens (the camera holds still), the end
export const ORDER = ["intro", "lobby", "book"];
// where each panel sits in the lobby view: [x, y] as fractions of the screen, and how far into the room
const PANEL_SPOTS = {
  checkin: [0.445, 0.4, 11],
  requests: [0.645, 0.37, 13],
  rooms: [0.835, 0.44, 12],
  tasks: [0.27, 0.8, 7],
  housekeeping: [0.85, 0.8, 7.5],
};

const WARM = 0xb08cff; // the lobby's light: violet (the pendants and lamps stay gold, the one warm touch)
const rand = (a, b) => a + Math.random() * (b - a);

export function createLobby(canvas, { preview = false } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- renderer, scene, camera
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.75)); // phones: fewer pixels to fill
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.78;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e0816);
  scene.fog = new THREE.Fog(0x150d22, 20, 60);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.15; // a soft sheen on polished things, not daylight
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xd6c8ff, 0x1a1028, 0.3));
  const point = (x, y, z, i, d) => {
    const l = new THREE.PointLight(WARM, i, d, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  point(0, 3.2, -2.5, 30, 14); // over the desk
  point(0, 5, -7, 26, 14); // the slat wall
  point(-8, 2.6, -2, 18, 11); // lounge
  point(8, 7, -12, 60, 28); // atrium
  point(5, 3, 2.5, 14, 12); // foreground right

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
  // light strips: brighter than white so the bloom picks them up
  const glow = (color = WARM, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: true });
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };

  // ---------------------------------------------------------------- textures drawn on canvases
  function marbleTex(base, vein, tiles = 0) {
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const g = c.getContext("2d");
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 1024);
    // soft clouds
    for (let i = 0; i < 40; i++) {
      const x = rand(0, 1024), y = rand(0, 1024), r = rand(80, 260);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(255,255,255,0.08)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 1024, 1024);
    }
    // veins: long wandering strokes
    g.strokeStyle = vein;
    for (let i = 0; i < 26; i++) {
      g.lineWidth = rand(0.6, 2.4);
      g.globalAlpha = rand(0.15, 0.55);
      g.beginPath();
      let x = rand(-100, 1124), y = rand(-100, 1124);
      g.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        const nx = x + rand(-60, 220), ny = y + rand(40, 180);
        g.quadraticCurveTo(x + rand(-80, 80), y + rand(-40, 120), nx, ny);
        x = nx;
        y = ny;
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    if (tiles) {
      g.strokeStyle = "rgba(28,18,44,0.35)";
      g.lineWidth = 3;
      for (let i = 0; i <= tiles; i++) {
        const p = (i / tiles) * 1024;
        g.beginPath();
        g.moveTo(p, 0);
        g.lineTo(p, 1024);
        g.moveTo(0, p);
        g.lineTo(1024, p);
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }
  function windowsTex() {
    // rows of warm lit windows for the upper floors behind the balconies
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const g = c.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1024, 512);
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 18; k++) {
        if (Math.random() < 0.3) continue;
        g.fillStyle = `rgba(${(180 + Math.random() * 40) | 0},160,255,${rand(0.35, 0.9)})`;
        g.fillRect(k * 57 + 10, r * 128 + 30, 36, 60);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function uplightTex() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 256;
    const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, "rgba(200,175,255,0.9)");
    gr.addColorStop(0.35, "rgba(180,150,255,0.35)");
    gr.addColorStop(1, "rgba(170,140,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 256);
    const side = g.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, "rgba(0,0,0,1)");
    side.addColorStop(0.5, "rgba(0,0,0,0)");
    side.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = side;
    g.fillRect(0, 0, 64, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const marbleWarm = marbleTex("#a99dbf", "#4e3f68");
  const floorTex = marbleTex("#8e83a6", "#3c2f56", 4);
  floorTex.repeat.set(10, 10);
  const marble = std(0xffffff, { map: marbleWarm, roughness: 0.22 });
  const wood = std(0x4a3470, { roughness: 0.55 });
  const darkWood = std(0x1c1428, { roughness: 0.6 });
  const brass = std(0xc9a063, { metalness: 1, roughness: 0.3 });

  // ---------------------------------------------------------------- floor: marble over a mirror
  let reflector = null;
  if (!small) {
    reflector = new Reflector(new THREE.PlaneGeometry(90, 90), { textureWidth: 1024, textureHeight: 1024, color: 0x5a544e });
    reflector.rotation.x = -Math.PI / 2;
    scene.add(reflector);
  }
  {
    const f = add(new THREE.PlaneGeometry(90, 90), std(0xffffff, { map: floorTex, roughness: 0.18, transparent: !small, opacity: small ? 1 : 0.8 }), 0, 0.003, 0);
    f.rotation.x = -Math.PI / 2;
  }

  // ---------------------------------------------------------------- the slat wall behind the desk
  add(new THREE.BoxGeometry(34, 18, 0.3), std(0x140c20), 0, 9, -9.2);
  {
    const n = 38, slat = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 11, 0.18), wood, n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) slat.setMatrixAt(i, m.makeTranslation(-6.5 + i * 0.35, 5.5, -8.95));
    scene.add(slat);
    for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(0.035, 11, 0.02), glow(WARM, 2.2), -6.33 + i * 2.1, 5.5, -9.04);
    add(new THREE.BoxGeometry(13.4, 0.05, 0.05), glow(WARM, 3.5), 0, 11.05, -8.85); // cove at the top
    add(new THREE.BoxGeometry(13.4, 0.04, 0.05), glow(WARM, 2.5), 0, 0.05, -8.85);
  }

  // ---------------------------------------------------------------- marble columns, washed by uplights
  const upTex = uplightTex();
  for (const [x, z] of [[-7.6, -0.5], [-3.6, -10.5], [5, -9.5], [12.5, -7], [-12, -9]]) {
    add(new THREE.BoxGeometry(1.5, 17, 1.5), marble, x, 8.5, z);
    const u = add(new THREE.PlaneGeometry(1.5, 6), new THREE.MeshBasicMaterial({ map: upTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), x, 3, z + 0.76);
    u.renderOrder = 1;
    add(new THREE.BoxGeometry(1.6, 0.04, 1.6), glow(WARM, 2), x, 0.04, z);
  }

  // ---------------------------------------------------------------- the reception desk: a marble arc ringed with light
  const DESK = new THREE.Vector3(0.2, 0, -6.4); // centre of its curve (the desk bulges toward the camera)
  const deskFrom = scene.children.length;
  {
    const R0 = 3.2, R1 = 3.9, A0 = Math.PI * 1.18, A1 = Math.PI * 1.82; // arc facing the camera
    const shape = new THREE.Shape();
    shape.absarc(0, 0, R1, A0, A1, false);
    shape.absarc(0, 0, R0, A1, A0, true);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1.15, bevelEnabled: false, curveSegments: 48 });
    g.rotateX(-Math.PI / 2);
    add(g, marble, DESK.x, 0, DESK.z);
    const top = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 48 });
    top.rotateX(-Math.PI / 2);
    add(top, std(0x221836, { roughness: 0.25 }), DESK.x, 1.15, DESK.z).scale.set(1.02, 1, 1.02);
    // light strips along the base and under the top
    for (const [y, k] of [[0.06, 3.2], [1.1, 2.2]]) {
      const t = new THREE.TorusGeometry(R1 + 0.03, 0.025, 6, 96, A1 - A0);
      t.rotateZ(A0);
      t.rotateX(-Math.PI / 2);
      add(t, glow(WARM, k), DESK.x, y, DESK.z);
    }
    // a laptop and a lamp on the desk
    const at = (a, r) => [DESK.x + Math.cos(a) * r, DESK.z - Math.sin(a) * r];
    const [lx, lz] = at(Math.PI * 1.45, 3.55);
    add(new THREE.BoxGeometry(0.42, 0.02, 0.3), std(0x111111, { roughness: 0.3 }), lx, 1.22, lz);
    const scr = add(new THREE.PlaneGeometry(0.42, 0.28), glow(0xbfd4ff, 1.2), lx, 1.36, lz - 0.14);
    scr.rotation.x = -0.25;
    const [ax, az] = at(Math.PI * 1.32, 3.55);
    add(new THREE.CylinderGeometry(0.03, 0.06, 0.32, 12), brass, ax, 1.37, az);
    add(new THREE.CylinderGeometry(0.11, 0.15, 0.2, 20, 1, true), glow(0xffd29a, 2.2), ax, 1.6, az);
  }
  for (const m of scene.children.slice(deskFrom)) {
    m.position.sub(DESK).multiplyScalar(1.3).add(DESK);
    m.scale.multiplyScalar(1.3);
  }
  // pendants over the desk
  for (let i = 0; i < 5; i++) {
    const x = DESK.x - 3 + i * 1.5, z = DESK.z + 3.2 - Math.abs(i - 2) * 0.35;
    add(new THREE.SphereGeometry(0.11, 16, 12), glow(0xffd29a, 3), x, 4.8, z);
    add(new THREE.CylinderGeometry(0.004, 0.004, 11.2, 4), std(0x111111), x, 10.4, z);
  }

  // ---------------------------------------------------------------- the atrium: curved balconies with light lines
  {
    const C = new THREE.Vector3(9.5, 0, -17), R = 8.2, A0 = Math.PI * 0.95, A1 = Math.PI * 1.7, arc = A1 - A0;
    // the curved wall of rooms behind
    const wall = new THREE.CylinderGeometry(R - 0.9, R - 0.9, 16, 72, 1, true, A0 + Math.PI / 2, arc);
    add(wall, std(0x1a1028, { emissive: 0xffffff, emissiveMap: windowsTex(), emissiveIntensity: 0.9 }), C.x, 8, C.z);
    for (const y of [3.6, 6.8, 10, 13.2]) {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, R, A0, A1, false);
      shape.absarc(0, 0, R - 0.9, A1, A0, true);
      const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: false, curveSegments: 64 });
      slab.rotateX(-Math.PI / 2);
      add(slab, std(0xcfc6e0, { roughness: 0.4 }), C.x, y, C.z);
      // a light line under the slab edge and a thinner one along the rail
      for (const [dy, r, k] of [[0.02, R + 0.02, 3.2], [1.05, R - 0.05, 1.6]]) {
        const t = new THREE.TorusGeometry(r, dy > 0.5 ? 0.012 : 0.03, 6, 140, arc);
        t.rotateZ(A0);
        t.rotateX(-Math.PI / 2);
        add(t, glow(WARM, k), C.x, y + dy, C.z);
      }
      // glass rail
      const glass = new THREE.CylinderGeometry(R - 0.05, R - 0.05, 1, 72, 1, true, A0 + Math.PI / 2, arc);
      add(glass, new THREE.MeshBasicMaterial({ color: 0xd9ccff, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }), C.x, y + 0.9, C.z);
    }
  }

  // ---------------------------------------------------------------- ceiling with downlights
  add(new THREE.PlaneGeometry(90, 90), std(0x0c0814), 0, 16, 0).rotation.x = Math.PI / 2;
  {
    const n = 60, dl = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 12), glow(0xd6c8ff, 2.5), n), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) dl.setMatrixAt(i, m.compose(v.set(-15 + (i % 10) * 3.3, 15.98, -20 + Math.floor(i / 10) * 4), q, s));
    scene.add(dl);
  }

  // ---------------------------------------------------------------- trees in planters
  // each tree: a trunk, a few branches, and a canopy of small leaf cards clustered in clumps
  const leafGeo = new THREE.PlaneGeometry(0.16, 0.09);
  leafGeo.translate(0.08, 0, 0);
  const leafMat = std(0xffffff, { roughness: 0.8, side: THREE.DoubleSide });
  const leafCols = [0x4a5a2c, 0x6b7333, 0x34431f, 0x7e7a3a, 0x58662e].map((c) => new THREE.Color(c));
  const LEAVES = small ? 700 : 1600;
  function tree(x, z, s) {
    add(new THREE.CylinderGeometry(0.75 * s, 0.6 * s, 0.8 * s, 24), std(0x1e1630, { roughness: 0.4 }), x, 0.4 * s, z);
    add(new THREE.TorusGeometry(0.75 * s, 0.015, 6, 48), glow(WARM, 1.6), x, 0.8 * s, z).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.06 * s, 0.12 * s, 4.4 * s, 8), std(0x3a2717), x, 3 * s, z);
    const clumps = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand(-0.3, 0.3), r = rand(0.5, 1.5) * s;
      const c = new THREE.Vector3(x + Math.cos(a) * r, (4.4 + rand(-0.3, 1.6)) * s, z + Math.sin(a) * r * 0.8);
      clumps.push([c, rand(0.5, 0.85) * s]);
      // a branch from the trunk out to the clump
      const from = new THREE.Vector3(x, c.y - 1.1 * s, z), len = from.distanceTo(c);
      const b = add(new THREE.CylinderGeometry(0.02 * s, 0.04 * s, len, 5), std(0x3a2717), (from.x + c.x) / 2, (from.y + c.y) / 2, (from.z + c.z) / 2);
      b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(from).normalize());
    }
    const im = new THREE.InstancedMesh(leafGeo, leafMat, LEAVES), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let i = 0; i < LEAVES; i++) {
      const [c, r] = clumps[i % clumps.length];
      v.set(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize().multiplyScalar(r * Math.cbrt(Math.random())).add(c);
      e.set(rand(-1, 1), rand(0, 6.28), rand(-0.6, 0.6));
      im.setMatrixAt(i, m.compose(v, q.setFromEuler(e), sc.setScalar(rand(0.8, 1.5) * s)));
      im.setColorAt(i, leafCols[(Math.random() * leafCols.length) | 0].clone().multiplyScalar(rand(0.6, 1.25)));
    }
    scene.add(im);
  }
  tree(-5.6, -6.2, 1.05);
  tree(2.8, -11.5, 1.3);
  tree(8, -4.5, 0.95);
  tree(-10.5, -6, 1.3);
  tree(13, -12, 1.5);

  // ---------------------------------------------------------------- the lounge on the left
  for (const [x, z, r] of [[-9.2, -2.6, 0.35], [-6.8, 1.6, -0.25]]) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = r;
    scene.add(g);
    const sofa = std(0x5b4a7a, { roughness: 0.95 });
    const p = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      g.add(m);
    };
    p(new THREE.BoxGeometry(2.4, 0.42, 0.95), sofa, 0, 0.21, 0);
    p(new THREE.BoxGeometry(2.4, 0.5, 0.22), sofa, 0, 0.6, -0.37);
    p(new THREE.BoxGeometry(0.5, 0.5, 0.5), darkWood, 1.6, 0.25, 0);
    p(new THREE.CylinderGeometry(0.04, 0.09, 0.4, 12), brass, 1.6, 0.7, 0);
    p(new THREE.CylinderGeometry(0.17, 0.22, 0.28, 20, 1, true), glow(0xffd29a, 2.4), 1.6, 1.02, 0);
  }

  // ---------------------------------------------------------------- the luggage cart
  {
    const g = new THREE.Group();
    g.position.set(4.2, 0, -4.4);
    g.rotation.y = -0.4;
    scene.add(g);
    const p = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    p(new THREE.BoxGeometry(1.3, 0.06, 0.7), brass, 0, 0.32, 0);
    for (const s of [-1, 1]) p(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 8), brass, s * 0.62, 1.1, 0);
    const arch = p(new THREE.TorusGeometry(0.62, 0.025, 8, 24, Math.PI), brass, 0, 1.9, 0);
    arch.rotation.z = 0;
    p(new THREE.BoxGeometry(0.5, 0.7, 0.3), std(0x1a1a1c, { roughness: 0.4 }), -0.3, 0.7, 0);
    p(new THREE.BoxGeometry(0.42, 0.55, 0.28), std(0x3a2a1e, { roughness: 0.5 }), 0.25, 0.63, 0.05);
    for (const s of [-1, 1]) for (const t of [-1, 1]) p(new THREE.SphereGeometry(0.07, 8, 6), std(0x111111), s * 0.55, 0.08, t * 0.28);
  }

  // a suitcase left by the desk
  add(new THREE.BoxGeometry(0.42, 0.62, 0.24), std(0x1a1a1c, { roughness: 0.35 }), DESK.x + 1.2, 0.38, DESK.z + 6.1);

  // ---------------------------------------------------------------- warm dust in the air
  {
    const n = 260, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([rand(-14, 14), rand(0.5, 9), rand(-14, 6)], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd6c8ff, size: 0.04, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
  }

  // ---------------------------------------------------------------- post
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), small ? 0.4 : 0.65, small ? 0.35 : 0.5, 0.85);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------------------------------------------------------------- camera, anchors
  const pose = { pos: new THREE.Vector3(...SECTIONS.lobby.pos), look: new THREE.Vector3(...SECTIONS.lobby.look) };
  const goal = { pos: pose.pos.clone(), look: pose.look.clone() };
  const anchors = {};
  for (const k in PANEL_SPOTS) anchors[k] = new THREE.Vector3();
  const lobbyCam = new THREE.PerspectiveCamera();
  let W = 1, H = 1;
  function placeAnchors() {
    // aim a camera standing in the lobby pose through each panel's screen spot, and step that far into the room
    lobbyCam.copy(camera);
    lobbyCam.position.set(...SECTIONS.lobby.pos);
    lobbyCam.lookAt(...SECTIONS.lobby.look);
    lobbyCam.updateMatrixWorld();
    for (const [k, [sx, sy, depth]] of Object.entries(PANEL_SPOTS)) {
      const v = new THREE.Vector3(sx * 2 - 1, 1 - sy * 2, 0.5).unproject(lobbyCam).sub(lobbyCam.position).normalize();
      anchors[k].copy(lobbyCam.position).addScaledVector(v, depth);
    }
  }
  function fit() {
    W = innerWidth;
    H = innerHeight;
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    camera.aspect = W / H;
    // upright screens: a wider lens so the desk and the balconies both fit
    camera.fov = W / H < 1 ? 58 : 42;
    camera.updateProjectionMatrix();
    placeAnchors();
    setProgress(lastP); // turning the screen swaps between the wide and upright poses
  }
  let lastP = 1;
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(); // used by setProgress, which fit() calls
  fit();
  addEventListener("resize", fit);

  const tmp = new THREE.Vector3();
  function project(p) {
    tmp.copy(p).project(camera);
    return { x: ((tmp.x + 1) / 2) * W, y: ((1 - tmp.y) / 2) * H, dist: camera.position.distanceTo(p), visible: tmp.z < 1 && Math.abs(tmp.x) < 1.3 && Math.abs(tmp.y) < 1.3 };
  }
  // between two screens the camera eases from one pose to the next, so it settles as each screen snaps in
  function setProgress(p) {
    p = lastP = Math.max(0, Math.min(ORDER.length - 1, p));
    const i = Math.min(Math.floor(p), ORDER.length - 2), f0 = p - i, f = f0 * f0 * (3 - 2 * f0);
    const set = camera.aspect < 1 ? PORTRAIT : SECTIONS;
    const a = set[ORDER[i]], b = set[ORDER[i + 1]];
    goal.pos.copy(pa.set(...a.pos)).lerp(pb.set(...b.pos), f);
    goal.look.copy(pa.set(...a.look)).lerp(pb.set(...b.look), f);
    if (still) {
      pose.pos.copy(goal.pos);
      pose.look.copy(goal.look);
    }
  }
  function setSection(id) {
    const s = SECTIONS[id] || SECTIONS.lobby;
    goal.pos.set(...s.pos);
    goal.look.set(...s.look);
    if (still) {
      pose.pos.copy(goal.pos);
      pose.look.copy(goal.look);
    }
  }

  // ---------------------------------------------------------------- pointer
  let aimX = 0, aimY = 0, px = 0, py = 0;
  addEventListener("pointermove", (e) => {
    aimX = e.clientX / W - 0.5;
    aimY = e.clientY / H - 0.5;
  });
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !("pointer" in (e.data || {}))) return;
    const p = e.data.pointer;
    aimX = p ? p[0] - 0.5 : 0;
    aimY = p ? p[1] - 0.5 : 0;
  });

  // ---------------------------------------------------------------- loop
  const frameFns = [];
  let last = performance.now() / 1000, frames = 0;
  function loop(ms) {
    // phones draw at most 30 frames a second, which saves battery and keeps scrolling smooth
    if (small && ms - last * 1000 < 30) return;
    const t = ms / 1000, dt = Math.min(0.05, t - last);
    last = t;
    if (!still) {
      const k = 1 - Math.pow(0.0025, dt); // glide toward the chosen section
      pose.pos.lerp(goal.pos, k);
      pose.look.lerp(goal.look, k);
      px += (aimX - px) * 0.04;
      py += (aimY - py) * 0.04;
    }
    camera.position.copy(pose.pos).add(tmp.set(px * 0.8, -py * 0.35, 0));
    camera.lookAt(pose.look);
    composer.render();
    for (const fn of frameFns) fn();
    // after the first frames, tell the page the lobby is ready (the loading screen lifts)
    if (++frames === 2) document.documentElement.classList.add("ready");
  }
  renderer.setAnimationLoop(loop);
  // stop drawing while the tab is hidden
  document.addEventListener("visibilitychange", () => renderer.setAnimationLoop(document.hidden ? null : loop));

  return { anchors, project, setSection, setProgress, onFrame: (fn) => frameFns.push(fn), preview };
}

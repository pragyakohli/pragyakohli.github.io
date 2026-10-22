// The intro sequence that runs before the 3D scene is revealed.
import { audio } from "./audio.js";
import { sleep } from "./fx.js";
import { asciiGeo } from "./ascii-geo.js";

const $ = (s) => document.querySelector(s);
const hex = (n) => Math.floor(Math.random() * 16 ** n).toString(16).toUpperCase().padStart(n, "0");
const pick = (a) => a[(Math.random() * a.length) | 0];

let skipped = false;
const wait = (ms) => (skipped ? Promise.resolve() : sleep(ms));

function show(id) {
  document.querySelectorAll("#boot .stage").forEach((s) => s.classList.toggle("on", s.id === id));
}

// Plausible-looking telemetry noise for the trace panels.
const PREFIX = ["SNR", "PACKET", "CHRONO_DAEMON", "LOCK", "RX", "DSP", "TIME", "BUF", "AUTH", "MAP", "LOG", "SYS", "NET", "GPU", "IO", "PROC", "SEC", "EVT", "CACHE", "SCHED", "HAL", "DIAG", "ASM", "LINK", "FLOW", "META", "AUDIT", "CRC"];
const BITS = [
  () => `SYNC WORD 0X${hex(4)}`,
  () => `FRAME ${10000 + ((Math.random() * 9000) | 0)}`,
  () => `PORT 0X${hex(4)}`,
  () => `LAT P50 ${(Math.random()).toFixed(1)}MS`,
  () => `WINDOW ${pick([1024, 2048, 4096])}`,
  () => `CRC PASS`,
  () => `HEAP ${(Math.random() * 90) | 0}%`,
  () => `THREADS 0${(Math.random() * 9) | 0}`,
  () => `MTU 1500`,
  () => `LOSS 0%`,
  () => `QUEUE ${(Math.random() * 4) | 0}`,
  () => `WATCHDOG ARMED`,
  () => `DRIFT WITHIN TOL`,
  () => `HANDSHAKE DEFERRED`,
  () => `CACHE COLD`,
  () => `ROUTE STABLE`,
  () => `TICK 16.6MS`,
  () => `CHECKSUM 0X${hex(5)}`,
];
const traceLine = () => `${pick(PREFIX)}:// ${[0, 1, 2, 3].map(() => pick(BITS)()).join(" . ")} ....`;
const hexLine = (o) => `0X${(0x4000 + o * 16).toString(16).toUpperCase()}  ${[0, 1, 2, 3, 4, 5, 6, 7].map(() => hex(2)).join(" ")}`;

async function fillTrace(el, lines, speed) {
  for (const l of lines) {
    if (skipped) return;
    const row = document.createElement("div");
    el.appendChild(row);
    // Lines appear in chunks, not char by char, so the panels fill fast.
    for (let i = 0; i <= l.length; i += 14) {
      row.textContent = l.slice(0, i);
      await wait(speed);
    }
    row.textContent = l;
    audio.tick();
  }
}

// Screen 2: the trace panels fill while 3-2-1 counts down in the middle; when the count ends the site opens,
// whether or not the panels have finished.
async function traces() {
  show("st-trace");
  const a = $("#traceA"), b = $("#traceB"), c = $("#traceC");
  const A = Array.from({ length: 13 }, traceLine);
  A.push("FRAME DUMP // SEQ 18492", ` HDR  ${hex(2)} ${hex(2)} 00 FA  4C 1A 10 00`, ` PAY  FF 13 22 00  9B C3 00 18`, ` CRC  PASS . LEN 512 . PAD 0`);
  const B = Array.from({ length: 15 }, traceLine);
  const C = [`HEX DUMP // OFFSET 0X4000 ..........................`, ...[0, 1, 2, 3].map(hexLine), ...Array.from({ length: 8 }, traceLine), `END TRACE-C // REPORT CLOSED . STREAM IDLE`];
  audio.sweep();
  fillTrace(a, A, 8);
  fillTrace(b, B, 7);
  fillTrace(c, C, 9);
  await countdown();
  skipped = true; // stops the panels
}

async function countdown() {
  const n = $("#countNum");
  await wait(300);
  for (const v of ["3", "2", "1"]) {
    if (skipped) return;
    n.textContent = v;
    n.classList.remove("pop");
    void n.offsetWidth;
    n.classList.add("pop");
    audio.blip();
    await wait(600);
  }
}

// Runs the whole intro. Resolves when the boot overlay should be swapped for the scene.
export async function runBoot() {
  const boot = $("#boot");
  asciiGeo(boot);
  show("st-gate");

  // 1. audio gate - waits for the visitor.
  // the prompt says [Y/N], so the keys answer it as well
  const onKey = (e) => {
    const k = e.key.toLowerCase();
    if (k === "y" || k === "n") $(k === "y" ? "#audioOn" : "#audioOff").click();
  };
  addEventListener("keydown", onKey);
  await new Promise((resolve) => {
    $("#audioOn").addEventListener("click", () => (audio.set(true), resolve()));
    $("#audioOff").addEventListener("click", () => (audio.set(false), resolve()));
  });
  removeEventListener("keydown", onKey);
  audio.blip();

  const skip = $("#skipBoot");
  skip.hidden = false;
  skip.addEventListener("click", () => {
    skipped = true;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  });

  await traces(); // 2. scrolling text panels with 3-2-1 in the middle
  skip.hidden = true;
  return boot;
}

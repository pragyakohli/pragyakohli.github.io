// Linux-style boot log shown over the work page while it loads: "[  OK  ] Mounted /work" and so on.
// Lines print one by one, then the log fades out. Any click or key skips it.
import { works } from "../work/index.js";
import { audio } from "./audio.js";
import { sleep } from "./fx.js";

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export async function runWorkBoot() {
  const el = document.createElement("div");
  el.className = "sysboot";
  document.body.appendChild(el);

  const lines = [
    ["OK", "Started portfolio kernel 6.1-pk"],
    ["OK", "Mounted /concept-work"],
    ["OK", "Started ascii-renderer.service"],
    ["INFO", `Found ${works.length} studies`],
    ...works.map((w, i) => ["OK", `Loaded /concept-work/${String(i + 1).padStart(2, "0")}-${slug(w.title)}${w.page ? ".html" : w.html ? ".css" : ".glsl"}`]),
    ["OK", "Reached target WebGL"],
    ["OK", "Reached target Concept Work"],
  ];

  let skipped = false;
  const skip = () => (skipped = true);
  addEventListener("pointerdown", skip, { once: true });
  addEventListener("keydown", skip, { once: true });

  for (const [tag, text] of lines) {
    if (skipped) break;
    const row = document.createElement("div");
    row.innerHTML = `<span class="st ${tag.toLowerCase()}">[${tag === "OK" ? "  OK  " : " INFO "}]</span> `;
    row.append(text);
    el.appendChild(row);
    audio.tick();
    await sleep(70 + Math.random() * 110);
  }
  if (!skipped) {
    const prompt = document.createElement("div");
    prompt.className = "caret";
    prompt.textContent = "pragya@portfolio:~/concept-work$ ./start";
    el.appendChild(prompt);
    await sleep(500);
  }

  removeEventListener("pointerdown", skip);
  removeEventListener("keydown", skip);
  el.classList.add("out");
  await sleep(450);
  el.remove();
}

// Contact page: an ASCII-styled form. Submissions go to a Google Sheet through a Google Apps Script
// web app (see GOOGLE_SHEETS_SETUP.md). Texts, options and the script URL live in `contact` in content.js.
import { site, location as place, contact } from "./content.js";
import { audio } from "./audio.js";
import { scramble, sleep, wireSfx } from "./fx.js";

const $ = (s) => document.querySelector(s);
const form = $("#contactForm");
const BAR = 20;
const bar = (p) => `[${"#".repeat(Math.round(p * BAR))}${".".repeat(BAR - Math.round(p * BAR))}]`;

audio.restore();
$("#audioToggle").addEventListener("click", () => audio.set(!audio.on));
document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = site.name));

// ---------- text ----------
$("#cSub").textContent = contact.subheading;
$("#cServiceLabel").textContent = contact.serviceLabel.toUpperCase();
$("#cSend").textContent = `[ ${contact.button.toUpperCase()} -> ]`;
$("#cMeta").textContent = [`LOCATION ...... ${place.toUpperCase()}`, `REPLY TIME .... ${contact.replyTime.toUpperCase()}`, `STATUS ........ OPEN FOR PROJECTS`].join("\n");
scramble($("#cHeading"), contact.heading.toUpperCase(), 900);

// services as ASCII radio buttons: ( * ) picked, (   ) not
$("#cServices").innerHTML = contact.services
  .map((s, i) => `<label class="radio"><input type="radio" name="service" value="${s}"${i === 0 ? " checked" : ""} /><span class="mark"></span>${s}</label>`)
  .join("");
$("#cServices").addEventListener("change", () => audio.blip());

// ---------- live checks: each required field shows [ OK ] or [ !! ] once touched ----------
const checks = {
  name: (v) => v.trim().length > 1,
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  message: (v) => v.trim().length > 4,
};
function check(el, show) {
  const box = el.closest("[data-check]");
  const ok = checks[box.dataset.check](el.value);
  if (show || box.classList.contains("touched")) {
    box.classList.add("touched");
    box.classList.toggle("bad", !ok);
    box.querySelector(".ok-tag").textContent = ok ? "[ OK ]" : "[ !! ]";
  }
  return ok;
}
form.querySelectorAll("[data-check] input, [data-check] textarea").forEach((el) => {
  el.addEventListener("blur", () => el.value && check(el, true));
  el.addEventListener("input", () => {
    check(el, false);
    if (Math.random() < 0.5) audio.tick();
  });
});
const msg = form.elements.message;
const count = () => ($("#cCount").textContent = `${String(msg.value.length).padStart(4, " ")} / 1000`);
msg.addEventListener("input", count);
// arriving from a concept study ("USE THIS ON YOUR SITE"): the message starts with what they were looking at
const about = new URLSearchParams(location.search).get("about");
const aboutLine = about ? about.slice(0, 1000) + "\n" : "";
msg.value = aboutLine;
count();

// ---------- sending ----------
const LAST_SENT_KEY = "contact:lastSent";
const lastSent = () => {
  try {
    return Number(localStorage.getItem(LAST_SENT_KEY)) || 0;
  } catch {
    return 0;
  }
};
const markSent = () => {
  try {
    localStorage.setItem(LAST_SENT_KEY, String(Date.now()));
  } catch {
    /* storage blocked: ignore */
  }
};

const status = (text, p = null) => {
  $("#cStatus").textContent = `STATUS: ${text}`;
  $("#cBar").textContent = p === null ? "" : `${bar(p)} ${String(Math.round(p * 100)).padStart(3)}%`;
};
status("READY");

let sending = false;
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sending) return;
  const fields = [...form.querySelectorAll("[data-check] input, [data-check] textarea")];
  const allOk = fields.map((el) => check(el, true)).every(Boolean);
  if (!allOk) {
    status("FIX THE FIELDS MARKED [ !! ]");
    audio.noise(0.15, 0.02);
    form.querySelector(".bad input, .bad textarea")?.focus();
    return;
  }
  if (Date.now() - lastSent() < contact.cooldownSeconds * 1000) {
    status(contact.cooldownMessage.toUpperCase());
    return;
  }
  const data = new FormData(form);
  if (data.get("company")) return showSent(); // spam trap was filled: pretend it worked
  if (!contact.endpoint) {
    console.error("Contact form: set `contact.endpoint` in js/content.js (see GOOGLE_SHEETS_SETUP.md).");
    status(contact.error.toUpperCase());
    return;
  }

  sending = true;
  form.classList.add("busy");
  $("#cSend").textContent = "[ TRANSMITTING... ]";
  // progress bar runs while the request is in flight; it waits at 90% until the request finishes
  let p = 0;
  const timer = setInterval(() => {
    p = Math.min(0.9, p + 0.06);
    status("TRANSMITTING", p);
    audio.tick();
  }, 90);
  try {
    // no-cors: Google's script URL doesn't send CORS headers, so the reply can't be read,
    // but the request reaches the sheet. A network failure still throws.
    await fetch(contact.endpoint, { method: "POST", mode: "no-cors", body: new URLSearchParams(data) });
    clearInterval(timer);
    status("SENT", 1);
    markSent();
    await sleep(300);
    showSent(data.get("name"));
  } catch {
    clearInterval(timer);
    status(contact.error.toUpperCase());
    audio.noise(0.2, 0.02);
  } finally {
    sending = false;
    form.classList.remove("busy");
    $("#cSend").textContent = `[ ${contact.button.toUpperCase()} -> ]`;
  }
});

// Swap the form for a short boot-log style confirmation, then bring the form back.
async function showSent(name = "") {
  const log = $("#sentLog");
  form.hidden = true;
  log.hidden = false;
  log.innerHTML = "";
  const lines = [
    ["ok", "Message packed"],
    ["ok", "Sent to pragya@portfolio"],
    ["ok", "Logged in the project inbox"],
  ];
  for (const [kind, text] of lines) {
    const row = document.createElement("div");
    row.innerHTML = `<span class="st ${kind}">[  OK  ]</span> `;
    row.append(text);
    log.appendChild(row);
    audio.tick();
    await sleep(260);
  }
  const done = document.createElement("div");
  done.className = "done-msg";
  done.innerHTML = `<b></b><span></span>`;
  done.querySelector("b").textContent = `> ${contact.successTitle.toUpperCase()}${name ? `, ${String(name).split(" ")[0].toUpperCase()}` : ""}`;
  done.querySelector("span").textContent = contact.success;
  log.appendChild(done);
  audio.confirm();
  form.reset();
  count();
  form.querySelectorAll("[data-check]").forEach((b) => {
    b.classList.remove("touched", "bad");
    b.querySelector(".ok-tag").textContent = "";
  });
  await sleep(contact.successSeconds * 1000);
  log.hidden = true;
  form.hidden = false;
  status("READY");
}

wireSfx();

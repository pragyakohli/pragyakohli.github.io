// Contact page: an ASCII-styled form. Submissions go to a Google Sheet through a Google Apps Script
// web app (see GOOGLE_SHEETS_SETUP.md). Texts, options and the script URL live in `contact` in content.js.
// The fields can also be filled by voice (js/voice.js does the listening).
import { site, location as place, contact } from "./content.js";
import { audio } from "./audio.js";
import { reducedMotion, scramble, sleep, wireSfx } from "./fx.js";
import { canListen, listen, stopListening, spoken } from "./voice.js";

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

// ---------- fill by voice ----------
// "FILL BY VOICE" is a spoken conversation: each question is read out loud, the answer is heard and
// written into its box, and at the end it offers to send. The box being asked is lit up and shows
// the question and SPEAKING / LISTENING; the others step back. While it runs every box shows a
// [ mic ]: pressing one jumps the conversation to that question.
function wireVoice() {
  const v = contact.voiceFill;
  const hintEl = $("#voiceHint");
  const allBtn = $("#voiceAll");
  const panel = $("#voicePanel"); // the bar at the bottom: QUESTION 2 / 5 [ BACK ] [ SKIP ] [ STOP ]
  const live = $("#voiceLive"); // moves into the box being asked
  const sendBox = $("#cSendBox");
  const hint = (text = v.hint) => (hintEl.textContent = text);
  // the line under the question: SPEAKING, LISTENING (blinks), GOT IT ...
  const state = (text, open = false) => {
    $("#voiceState").textContent = text;
    live.classList.toggle("live", open);
  };
  // Lights up one box and puts the question in it.
  const light = (box, question) => {
    box.classList.add("active");
    box.append(live);
    $("#voiceAsk").textContent = question;
    $("#voiceHeard").textContent = "";
    live.hidden = false;
    box.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
  };

  // A typed field. open() starts one answer: write() puts what was heard in the field and says
  // whether it is a usable answer, undo() brings back what was there before.
  // long: keeps listening across pauses. lead: text at the start of the field that a spoken answer keeps.
  const typed = (name, parse, long = false, lead = "") => {
    const el = form.elements[name];
    const good = () => (checks[name] ? checks[name](el.value) : Boolean(el.value));
    return {
      box: el.closest(".afield"),
      holder: el.closest(".ainput"),
      long,
      // [ REDO ]: the old answer is wiped before the question is asked again
      clear() {
        el.value = lead && el.value.startsWith(lead) ? lead : "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
        const box = el.closest("[data-check]");
        if (!box) return;
        box.classList.remove("touched", "bad");
        box.querySelector(".ok-tag").textContent = "";
      },
      open() {
        const prev = el.value;
        const before = lead && prev.startsWith(lead) ? lead : "";
        const set = (value) => {
          el.value = el.maxLength > 0 ? value.slice(0, el.maxLength) : value;
          el.dispatchEvent(new Event("input", { bubbles: true }));
        };
        return {
          write: (said) => (set(before + parse(said)), good()),
          undo: () => set(prev),
          settle: () => el.closest("[data-check]") && el.value && check(el, true),
        };
      },
    };
  };
  const radios = () => [...form.querySelectorAll('input[name="service"]')];
  // Says one option out loud and lights it up on screen for as long as it is being said.
  const sayOption = async (radio) => {
    const row = radio.closest(".radio");
    row.classList.add("reading");
    row.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
    await audio.say(radio.value.replace(/\s\+\s/g, " and "), true);
    row.classList.remove("reading");
  };
  const steps = {
    name: typed("name", spoken.name),
    email: typed("email", spoken.email),
    whatsapp: { ...typed("whatsapp", spoken.phone), optional: true },
    service: {
      box: $("#cServices").closest(".afield"),
      holder: $("#cServiceLabel").parentElement,
      plain: true, // no text box, so what was heard is shown under the question
      clear() {}, // one option is always picked
      // after the question, the options are read one by one; `go()` turns false if it was interrupted
      async readOut(go) {
        for (const radio of radios()) if (go()) await sayOption(radio);
      },
      // the choice is said back
      echo: () => sayOption(radios().find((r) => r.checked)),
      open() {
        const prev = radios().find((r) => r.checked);
        return {
          write: (said) => {
            const pick = spoken.choice(said, contact.services);
            if (pick) radios().find((r) => r.value === pick).checked = true;
            return Boolean(pick);
          },
          undo: () => prev && (prev.checked = true),
          settle: () => {},
        };
      },
    },
    // the message keeps the line about the concept study they came from, if there is one
    message: typed("message", (t) => t.charAt(0).toUpperCase() + t.slice(1), true, aboutLine),
  };
  const order = Object.keys(steps);

  let turn = 0; // goes up whenever listening starts or is stopped, so an older answer knows it was replaced
  let hearing = null; // the field being listened for
  let guided = false; // true while the conversation is running
  let pressed = null; // "redo" / "skip" / "stop" from the bar, or "jump" from a [ mic ], pressed during a question
  let jumpTo = 0; // the question a [ mic ] asked for

  const hush = () => "speechSynthesis" in window && speechSynthesis.cancel();
  function idle(text) {
    hearing = null;
    live.hidden = true;
    form.querySelectorAll(".active, .hearing, .reading").forEach((b) => b.classList.remove("active", "hearing", "reading"));
    form.querySelectorAll(".mic").forEach((m) => (m.textContent = "[ mic ]"));
    hint(text);
    status("READY");
    if (text) $("#voiceRow").scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
  }
  function endGuided() {
    guided = false;
    pressed = null;
    form.classList.remove("guided");
    panel.hidden = true;
  }
  const micError = (err) => {
    endGuided();
    idle(/not-allowed/.test(err.message) ? v.blocked : v.failed);
    audio.noise(0.15, 0.02);
  };

  // Asks one question: `line` is read out, then it listens. Resolves with "ok", "missed" (not a
  // usable answer), "silent" (nothing heard), "back", "redo" (ask this one again), "skip", "stop", "jump" (a [ mic ] was
  // pressed), "failed" (no microphone) or "replaced" (another answer started meanwhile).
  async function hear(key, line) {
    const step = steps[key];
    const mine = ++turn;
    const answer = step.open();
    idle();
    light(step.box, line || v.questions[key]);
    if (line) {
      // the question is finished before the microphone opens, so it doesn't hear itself
      state("SPEAKING");
      status("SPEAKING");
      await audio.say(line, true);
      await step.readOut?.(() => mine === turn && !pressed);
      if (mine !== turn) return "replaced";
    }
    let said = "";
    if (!pressed) {
      hearing = key;
      step.box.classList.add("hearing");
      step.mic.textContent = "[ rec ]";
      state("LISTENING", true);
      status("LISTENING");
      audio.blip();
      try {
        said = await listen({
          lang: v.lang,
          long: step.long,
          onInterim: (t) => {
            if (mine !== turn) return;
            if (step.plain) $("#voiceHeard").textContent = t;
            answer.write(t);
          },
        });
      } catch (err) {
        if (mine === turn) micError(err);
        return mine === turn ? "failed" : "replaced";
      }
      if (mine !== turn) return "replaced";
    }
    state("");
    status("READY");
    hearing = null;
    step.box.classList.remove("hearing");
    step.mic.textContent = "[ mic ]";
    // [ REDO ] (or saying "redo") asks this same question again; saying "back" goes to the one before
    const command = pressed || /^(?:(skip|next|pass)|(stop|cancel)|(back|go back|previous)|(redo))[.!]?$/i.exec(said);
    if (command) {
      answer.undo();
      const button = pressed;
      pressed = null;
      if (button) return button;
      return command[1] ? "skip" : command[2] ? "stop" : command[3] ? "back" : "redo";
    }
    if (!said) return "silent";
    const good = answer.write(said);
    answer.settle();
    return good ? "ok" : "missed";
  }

  // ----- the [ mic ] on each box (only shown while the conversation runs) -----
  for (const [key, step] of Object.entries(steps)) {
    const mic = document.createElement("button");
    mic.type = "button";
    mic.className = "mic";
    mic.textContent = "[ mic ]";
    mic.dataset.sfx = "";
    mic.setAttribute("aria-label", v.questions[key]);
    step.holder.append(mic);
    step.mic = mic;
    mic.addEventListener("click", () => {
      if (hearing === key) return stopListening(); // pressed again: that's the whole answer
      // another question's mic: the conversation jumps there
      jumpTo = order.indexOf(key);
      pressed = "jump";
      hush();
      stopListening();
    });
  }

  // ----- the conversation -----
  panel.querySelectorAll("[data-voice]").forEach((b) =>
    b.addEventListener("click", () => {
      pressed = b.dataset.voice;
      hush();
      stopListening();
    }),
  );

  allBtn.addEventListener("click", async () => {
    guided = true;
    form.classList.add("guided");
    panel.hidden = false;
    panel.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
    let i = 0;
    const asked = new Set(); // questions already asked: after a jump they are not asked again
    let jumped = false;
    const jump = () => {
      i = jumpTo;
      jumped = true;
    };
    for (;;) {
      while (i < order.length) {
        const key = order[i];
        $("#voiceStep").textContent = `QUESTION ${i + 1} / ${order.length}`;
        let result = await hear(key, v.questions[key]);
        const quiet = result === "silent";
        if (result === "missed" || (quiet && !steps[key].optional)) {
          // one more try before moving on
          result = await hear(key, `${v.retry} ${v.questions[key]}`);
        }
        if (result === "replaced" || result === "failed") return;
        if (quiet && result === "silent" && !steps[key].optional) {
          // asked twice and heard nothing: the microphone isn't picking them up, so don't keep asking
          endGuided();
          idle(v.silent);
          return audio.say(v.silent, true);
        }
        if (result === "stop") {
          endGuided();
          return idle();
        }
        if (result === "back") {
          i = Math.max(0, i - 1);
          continue;
        }
        if (result === "redo") {
          steps[key].clear();
          continue;
        }
        if (result === "jump") {
          jump();
          continue;
        }
        if (result === "ok") {
          // stays on this question for a moment, so a wrong answer can be redone before moving on
          state(v.gotIt.toUpperCase());
          audio.confirm();
          await steps[key].echo?.();
          for (let t = 0; t < v.checkSeconds * 10 && guided && !pressed; t++) await sleep(100);
          if (!guided) return;
          // a button pressed during that pause
          const button = pressed;
          pressed = null;
          if (button === "stop") {
            endGuided();
            return idle();
          }
          if (button === "redo") {
            steps[key].clear();
            continue;
          }
          if (button === "jump") {
            asked.add(key);
            jump();
            continue;
          }
        }
        asked.add(key);
        // after a jump, carry on with the first question not asked yet
        const next = order.findIndex((k) => !asked.has(k));
        i = !jumped ? i + 1 : next < 0 ? order.length : next;
      }

      // every question asked: offer to send, unless something still needs fixing
      const mine = ++turn;
      idle();
      const ready = [...form.querySelectorAll("[data-check] input, [data-check] textarea")].map((el) => check(el, true)).every(Boolean);
      $("#voiceStep").textContent = "LAST STEP";
      light(sendBox, ready ? v.askSend : v.fix);
      state("SPEAKING");
      await audio.say(ready ? v.askSend : v.fix, true);
      if (mine !== turn) return;
      let reply = "";
      if (ready && !pressed) {
        state("LISTENING", true);
        status("LISTENING");
        try {
          reply = await listen({ lang: v.lang, onInterim: (t) => mine === turn && ($("#voiceHeard").textContent = t) });
        } catch (err) {
          if (mine === turn) micError(err);
          return;
        }
        if (mine !== turn) return;
      }
      if (pressed === "redo") {
        // [ REDO ] at the last step: ask "send?" again
        pressed = null;
        continue;
      }
      if (pressed === "jump") {
        // a [ mic ] pressed at the last step: redo that question, then come back here
        pressed = null;
        jump();
        continue;
      }
      const send = ready && !pressed && /\b(send|yes|yeah|submit|go ahead)\b/i.test(reply);
      endGuided();
      idle(send ? undefined : ready ? v.review : v.fix);
      if (send) form.requestSubmit();
      else if (ready) audio.say(v.review, true);
      return;
    }
  });

  allBtn.textContent = `[ ${v.button.toUpperCase()} ]`;
  hint();
  $("#voiceRow").hidden = false;
}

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
if (canListen) wireVoice();
else {
  // this browser can't listen (Firefox): say where voice filling does work, without the button
  $("#voiceAll").hidden = true;
  $("#voiceHint").textContent = contact.voiceFill.unsupported;
  $("#voiceRow").hidden = false;
}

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

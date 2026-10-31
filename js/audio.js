// Tiny WebAudio SFX + speech-synth voice. Nothing plays unless the visitor picked "ON".
const KEY = "nni-audio";
let ctx = null;
let enabled = false;

function ensureCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
}

function tone(freq, dur, vol, type = "square", slideTo) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// The same voice every time. A freshly opened page has an empty voice list until the browser loads it, which made
// the first line on each page come out in the default voice; ask for the list now and wait for it if needed.
const pickVoice = () => speechSynthesis.getVoices().find((v) => v.lang.startsWith("en")) || null;
if ("speechSynthesis" in window) pickVoice();
function englishVoice() {
  const v = pickVoice();
  if (v || !("speechSynthesis" in window)) return Promise.resolve(v);
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(pickVoice()), 400);
    speechSynthesis.addEventListener("voiceschanged", () => (clearTimeout(t), resolve(pickVoice())), { once: true });
  });
}

export const audio = {
  get on() {
    return enabled;
  },
  set(on) {
    enabled = on;
    try {
      sessionStorage.setItem(KEY, on ? "1" : "0");
    } catch {}
    if (on) ensureCtx();
    else if ("speechSynthesis" in window) speechSynthesis.cancel();
    document.querySelectorAll("[data-audio-label]").forEach((el) => (el.textContent = on ? "ON" : "OFF"));
  },
  // Restores the choice from earlier in this tab (used by the work page).
  restore() {
    let v = null;
    try {
      v = sessionStorage.getItem(KEY);
    } catch {}
    enabled = v === "1";
    if (enabled) {
      // Browsers need a gesture before audio starts; resume on the first one.
      const resume = () => ensureCtx();
      addEventListener("pointerdown", resume, { once: true });
    }
    document.querySelectorAll("[data-audio-label]").forEach((el) => (el.textContent = enabled ? "ON" : "OFF"));
    return enabled;
  },
  tick() {
    tone(2200 + Math.random() * 900, 0.014, 0.012);
  },
  blip() {
    tone(1400, 0.05, 0.03, "square", 2100);
  },
  hover() {
    tone(3200, 0.02, 0.008, "sine");
  },
  confirm() {
    tone(660, 0.09, 0.035, "triangle", 990);
    setTimeout(() => tone(990, 0.14, 0.03, "triangle", 1320), 90);
  },
  sweep() {
    tone(180, 0.6, 0.03, "sawtooth", 1800);
  },
  noise(dur = 0.35, vol = 0.02) {
    if (!enabled || !ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 2400;
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
  },
  // Speaks a line (low voice). Resolves when it has finished (or right away if sound is off).
  // Browsers only allow speech after the visitor has clicked or pressed a key on this page, so a line is said on
  // the click that causes it (before leaving the page), never held back for a later click.
  async say(text) {
    if (!enabled || !("speechSynthesis" in window)) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    const u = new SpeechSynthesisUtterance(text);
    const voice = await englishVoice();
    if (voice) u.voice = voice;
    u.rate = 0.92;
    u.pitch = 0.55;
    u.volume = 0.8;
    // stop a line already playing; speaking straight after cancel() can be dropped in Chrome, so wait a moment
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel();
      await new Promise((r) => setTimeout(r, 60));
    }
    return new Promise((resolve) => {
      const done = () => (clearTimeout(timer), resolve());
      const timer = setTimeout(done, 1000 + text.length * 75); // in case the browser never reports the end
      u.onend = u.onerror = done;
      speechSynthesis.speak(u);
    });
  },
};

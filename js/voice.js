// Voice input for the contact form: listens through the browser's speech recognition and turns what was
// said into field values. Works in Chrome, Edge and Safari; `canListen` is false elsewhere (Firefox).
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = Boolean(SR);

const QUIET_MS = 2500; // long answers end after this much silence
let current = null;

// Ends the answer in progress, keeping what was heard so far.
export function stopListening() {
  current?.stop();
}

// Some phones repeat everything said so far in each new result; keep one copy.
const join = (all, piece) => (all && piece.toLowerCase().startsWith(all.toLowerCase()) ? piece : `${all} ${piece}`.trim());

// Listens for one answer and resolves with the text ("" if nothing was heard or it was cancelled).
// long: keeps listening across pauses (for the message). onInterim gets the text so far while they speak.
// Rejects with the browser's error code when the microphone can't be used ("not-allowed", "network" ...).
export function listen({ lang = "en-US", long = false, onInterim } = {}) {
  current?.abort();
  return new Promise((resolve, reject) => {
    const rec = new SR();
    current = rec;
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = long;
    let text = "";
    let failed = null;
    let quiet = 0;
    rec.onresult = (e) => {
      let done = "";
      let pending = "";
      for (const r of e.results) {
        const said = r[0].transcript.trim();
        if (r.isFinal) done = join(done, said);
        else pending = `${pending} ${said}`.trim();
      }
      text = `${done} ${pending}`.trim();
      onInterim?.(text);
      if (long) {
        clearTimeout(quiet);
        quiet = setTimeout(() => rec.stop(), QUIET_MS);
      }
    };
    rec.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") failed = e.error;
      if (e.error === "aborted") text = "";
    };
    rec.onend = () => {
      clearTimeout(quiet);
      if (current === rec) current = null;
      if (failed) reject(new Error(failed));
      else resolve(text);
    };
    try {
      rec.start();
    } catch {
      reject(new Error("start-failed"));
    }
  });
}

// ---------- what was said -> what goes in the field ----------
const NUMBERS = { zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

export const spoken = {
  // "my name is asha rao." -> "Asha Rao"
  name: (t) =>
    t
      .replace(/^((hi|hello|hey)[,.!\s]+)?(my name is|my name's|this is|i am|i'm|it's|it is)\s+/i, "")
      .replace(/[.?!,]+$/, "")
      .replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()),

  // "asha dot rao at gmail dot com" -> "asha.rao@gmail.com"
  email: (t) =>
    t
      .toLowerCase()
      .replace(/^(my )?(email|e-mail|mail)( address| id)?( is)?\s+/, "")
      .replace(/\s+at the rate( of)?\s+|\s+at\s+/g, "@")
      .replace(/\s*\b(dot|period|point)\b\s*/g, ".")
      .replace(/\s*\bunderscore\b\s*/g, "_")
      .replace(/\s*\b(dash|hyphen|minus)\b\s*/g, "-")
      .replace(/\s+/g, "")
      .replace(/[.,!?]+$/, ""),

  // "plus nine one, double eight 123" -> "+9188123"
  phone: (t) => {
    let out = "";
    let repeat = 1;
    for (const word of t.toLowerCase().replace(/plus/g, " + ").split(/[\s-]+/)) {
      if (word === "double" || word === "triple") {
        repeat = word === "double" ? 2 : 3;
        continue;
      }
      const digits = word in NUMBERS ? String(NUMBERS[word]) : word.replace(/[^\d+]/g, "");
      out += digits.length === 1 ? digits.repeat(repeat) : digits;
      repeat = 1;
    }
    return out.replace(/(?!^)\+/g, "");
  },

  // Picks the option that shares the most words with what was said; null when none (or two) fit.
  choice: (t, options) => {
    const said = t.toLowerCase();
    const scores = options.map((o) => o.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && said.includes(w)).length);
    const best = Math.max(...scores);
    return best > 0 && scores.filter((s) => s === best).length === 1 ? options[scores.indexOf(best)] : null;
  },
};

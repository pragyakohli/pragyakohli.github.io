/**
 * content.js - the ONE file to edit for text. The projects are in work/.
 * Everything here is plain values; layout and effects live in the other files.
 */

export const site = {
  name: "PRAGYA KOHLI", // top-left of the page
  headline: "WEB DEVELOPER", // the big line on the first screen
  tagline: "Designing, building and launching websites, end to end.", // the smaller line under it
};

// Shown on the first screen as "BASED IN ...".
export const location = "India";

// Technologies section (scroll down from the home screen). Add, remove or rename freely.
export const tech = [
  { group: "FRONTEND", items: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js"] },
  { group: "CREATIVE", items: ["Three.js", "WebGL / GLSL", "GSAP", "Canvas 2D"] },
  { group: "PLATFORMS", items: ["Shopify / Liquid", "WordPress", "Framer", "Git"] },
];
// These names get a red box on the technologies screen (must match the names above exactly).
export const techHighlight = ["Shopify / Liquid", "WordPress", "Framer", "Next.js"];

// Voice (only when the visitor turned sound ON): a welcome when the site opens, and a line when
// the visitor clicks through to connect.
export const voice = {
  welcome: "Welcome.",
  connect: "Connect with me.",
};

// Contact page (contact.html). Submissions go to a Google Sheet - see GOOGLE_SHEETS_SETUP.md.
export const contact = {
  endpoint:
    "https://script.google.com/macros/s/AKfycbyPvwByePR08-qTKw3rRXV78wWomMBPjxvMj-vHX7g3femp6CLZ41xEJSYY9JkOOYDTxQ/exec",
  heading: "Let's build your website.",
  subheading: "Tell me a little about your project - design, development or both - and I'll get back to you.",
  replyTime: "within 24 hours",
  serviceLabel: "What do you need?",
  services: ["Design + development", "Shopify store", "WordPress website", "Framer website", "Not sure yet"],
  button: "Send message",
  successTitle: "Message received",
  success: "Thank you. I'll read it and get back to you soon.",
  successSeconds: 6, // how long the confirmation shows before the form comes back
  cooldownSeconds: 60, // blocks sending again right after a submit (stops double clicks and spam)
  cooldownMessage: "Message just sent - please wait a minute before sending another",
  error: "Something went wrong - please try again in a moment",
  // Filling the form by voice (Chrome, Edge, Safari; the buttons don't show in other browsers).
  // "Fill by voice" is a spoken conversation: each question is read out loud, then it listens.
  voiceFill: {
    lang: "en-IN", // the accent the browser listens for: "en-IN", "en-US", "en-GB", "hi-IN" ...
    button: "Fill by voice",
    hint: "Don't want to type? I'll ask 5 short questions - just answer out loud.",
    unsupported: "Voice filling works in Chrome, Edge or Safari", // shown instead of the button in other browsers
    questions: {
      name: "What's your name?",
      email: "What's your email address?",
      whatsapp: "What's your phone or WhatsApp number? Say skip to leave it out.",
      service: "What do you need?", // then each option is read out and lit up in turn
      message: "Tell me about your project. Pause when you're done.",
    },
    gotIt: "Got it - press redo if it's wrong", // shown under each answer before moving on
    checkSeconds: 2.5, // how long it waits there
    retry: "Sorry, I didn't catch that.",
    silent: "I can't hear anything. Check your microphone and try again, or type your answers instead.",
    askSend: "All set. Say send to send it, or say no to check it first.",
    fix: "Almost there. Please fix the details marked on the form, then press send.",
    review: "Okay. Check the details, then press send.",
    blocked: "Microphone blocked - allow it in your browser, or type instead",
    failed: "Voice input isn't available right now - please type instead",
  },
};

// Screen 7: the two buttons shown after the technologies.
export const ctas = {
  heading: "WHAT DO YOU NEED?",
  connect: { title: "A NEW WEBSITE", text: "Tell me about your business and get a reply within 24 hours, with a plan for your site.", action: "START YOUR PROJECT", href: "contact.html" },
  concept: { title: "IDEAS FIRST", text: "Not sure yet? Play with live experiments and see what your site could feel like.", action: "SEE WHAT'S POSSIBLE", href: "work.html" },
};

// The concept work projects live in their own folder: work/ (one file each, listed in work/index.js).

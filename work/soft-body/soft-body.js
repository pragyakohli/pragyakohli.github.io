// Soft Body (metaballs)
import { HEAD, UV } from "../../js/shaders.js";

export default {
  title: "Soft Body",
  desc: "Blobs that melt together and follow your mouse.", // one line
  business: "Wellness or mindfulness app", // who the work is for, shown first on the card
  fit: "Slow, soft shapes that follow the mouse feel calm and alive - the mood a wellness brand wants - while staying light enough for any landing page.", // why it suits that business
  tech: ["WebGL", "GLSL"], // shown under the description
  // Words written over the study, so it reads like the first screen of a real website.
  // Change the text freely; the button opens the contact page. Remove `hero` to show the study bare.
  hero: {
    title: "Websites that feel alive.",
    text: "A background that moves with your visitor - soft, calm, and light enough for any landing page.",
    button: "START A PROJECT ->",
  },
  controls: false, // no CONTROLS box when it's open full screen (remove this line to bring the box back)
  // the study itself: a GLSL fragment shader. u_intensity, u_speed and u_scale are the GLOW, SPEED and SIZE sliders.
  frag: `${HEAD} void main(){ ${UV}
  float f = 0.;
  for (int i = 0; i < 5; i++){ float fi = float(i);
    vec2 c = .32 * u_scale * vec2(sin(t * .7 + fi * 1.7), cos(t * .9 + fi * 2.3));
    f += .018 / dot(uv - c, uv - c); }
  f += .012 / dot(uv - m, uv - m);
  float s = smoothstep(.95, 1.05, f);
  float rim = smoothstep(.75, 1., f) - smoothstep(1., 1.4, f);
  // sage and sand: a dark sage background, moss-green blobs, a warm sand glow on their edges
  vec3 col = mix(vec3(.118, .149, .125), vec3(.227, .278, .235), s);
  col += rim * vec3(.85, .81, .66) * .6 * u_intensity;
  col += s * .1 * smoothstep(.2, -.3, uv.y - uv.x * .3);
  gl_FragColor = vec4(col, 1.); }`,
};

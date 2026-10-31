// The opening: a 3D gradient tunnel drawn by one shader on a full-screen canvas (plain WebGL, no library).
// Almost black, with a faint violet haze that deepens toward one small point of light; the haze drifts slowly inward.
// set({ travel }) moves the viewer down the tunnel: 0 = standing at the mouth, 1 = at the point, where the screen has
// softened to the violet of the reception, which then takes over (no bright flash).
const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform vec2 res;
uniform float time, travel;
uniform vec2 aim; // the point drifts a little toward the pointer
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);
  uv -= aim * 0.06 * (1.0 - travel);
  // the point sits a little above the middle, clear of the headline; it centres as the viewer travels in
  uv.y -= 0.15 * res.y / min(res.x, res.y) * (1.0 - travel);
  // a rounded-square tunnel: part box, part circle, so it reads as a corridor, not a pipe
  vec2 a = abs(uv);
  float r = mix(length(uv), max(a.x * 0.82, a.y), 0.72) + 1e-4;
  // the haze in bands drifting inward; while travelling they run outward (the walls go past)
  float z = 0.32 / r - time * 0.15 + travel * travel * 7.0;
  float bands = 0.5 + 0.5 * sin(z * 2.2);
  // how close to the point: the haze only gathers near it
  float d = clamp(1.0 - r * mix(1.1, 0.55, travel), 0.0, 1.0);
  vec3 col = vec3(0.018, 0.01, 0.03) + vec3(0.16, 0.07, 0.36) * pow(d, 2.2) * (0.75 + 0.35 * bands);
  // the side walls a little darker than the floor and ceiling, which gives the space its shape
  col *= mix(1.0, 0.75, smoothstep(0.0, 0.08, a.x * 0.82 - a.y));
  // the point of light: a pinpoint, widening a little as the viewer gets close
  col += vec3(0.8, 0.72, 1.0) * exp(-r * mix(45.0, 5.0, travel * travel)) * mix(0.7, 0.5, travel);
  // at the end of the travel the screen settles on the reception's violet
  col = mix(col, vec3(0.22, 0.15, 0.42), smoothstep(0.55, 1.0, travel));
  // darker corners
  col *= mix(1.0, smoothstep(1.3, 0.15, length(uv)), 0.8 * (1.0 - travel));
  // a little grain so the gradient never shows steps
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createTunnel(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
  if (!gl) return { set() {} };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(prog, n);
  const uRes = u("res"), uTime = u("time"), uTravel = u("travel"), uAim = u("aim");

  let travel = 0, on = true, aimX = 0, aimY = 0, ax = 0, ay = 0;
  const fit = () => {
    const k = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(canvas.clientWidth * k) || 1;
    canvas.height = Math.round(canvas.clientHeight * k) || 1;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  fit();
  addEventListener("resize", fit);
  addEventListener("pointermove", (e) => {
    aimX = e.clientX / innerWidth - 0.5;
    aimY = 0.5 - e.clientY / innerHeight;
  });
  // the small card on the work page passes the pointer in
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !("pointer" in (e.data || {}))) return;
    const p = e.data.pointer;
    aimX = p ? p[0] - 0.5 : 0;
    aimY = p ? 0.5 - p[1] : 0;
  });
  const frame = (ms) => {
    requestAnimationFrame(frame);
    if (!on || document.hidden) return; // nothing drawn once the lobby has taken over
    ax += (aimX - ax) * 0.05;
    ay += (aimY - ay) * 0.05;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, still ? 0 : ms / 1000);
    gl.uniform1f(uTravel, travel);
    gl.uniform2f(uAim, ax, ay);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  requestAnimationFrame(frame);
  return {
    set(o) {
      if ("travel" in o) travel = o.travel;
      if ("on" in o) on = o.on;
    },
  };
}

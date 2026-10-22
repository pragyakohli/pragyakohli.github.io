// The GLSL shared by the shader studies in work/ + a minimal WebGL runner that shows one plainly or as coloured ASCII.
import { AsciiView } from "./ascii.js";

export const HEAD = `
precision highp float;
uniform vec2 u_res; uniform float u_time; uniform vec2 u_mouse;
uniform float u_intensity; uniform float u_speed; uniform float u_scale;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hash2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
`;

export const UV = `vec2 uv = (gl_FragCoord.xy - .5 * u_res) / u_res.y; float t = u_time * u_speed;
  vec2 m = (u_mouse - .5) * vec2(u_res.x / u_res.y, 1.);`;

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

export class ShaderView {
  // canvas: the visible canvas. ascii: draw the study as characters (cell = character height in CSS pixels)
  // instead of plain pixels.
  constructor(canvas, { ascii = false, cell = 13 } = {}) {
    if (ascii) {
      this.ascii = new AsciiView(canvas, { cell });
      this.canvas = document.createElement("canvas"); // the shader draws here, a few pixels per character
    } else this.canvas = canvas;
    const gl = (this.gl = this.canvas.getContext("webgl", { antialias: false }));
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.programs = new Map(); // fragment source -> compiled program, built the first time it is shown
    this.frag = null; // the study to draw: a work's `frag` (see work/)
    this.u = { intensity: 1, speed: 1, scale: 1, mouse: [0.5, 0.5] };
  }
  compile(frag) {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    const loc = (n) => gl.getUniformLocation(prog, n);
    return { prog, attr: gl.getAttribLocation(prog, "p"), res: loc("u_res"), time: loc("u_time"), mouse: loc("u_mouse"), intensity: loc("u_intensity"), speed: loc("u_speed"), scale: loc("u_scale") };
  }
  resize() {
    let w, h;
    if (this.ascii) {
      this.ascii.layout();
      w = this.ascii.srcW;
      h = this.ascii.srcH;
    } else {
      const dpr = Math.min(devicePixelRatio, 1.5);
      w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    }
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }
  render(time, frag = this.frag) {
    const gl = this.gl;
    if (!this.programs.has(frag)) this.programs.set(frag, this.compile(frag));
    const P = this.programs.get(frag);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(P.prog);
    gl.enableVertexAttribArray(P.attr);
    gl.vertexAttribPointer(P.attr, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(P.res, this.canvas.width, this.canvas.height);
    gl.uniform1f(P.time, time);
    gl.uniform2f(P.mouse, this.u.mouse[0], this.u.mouse[1]);
    gl.uniform1f(P.intensity, this.u.intensity);
    gl.uniform1f(P.speed, this.u.speed);
    gl.uniform1f(P.scale, this.u.scale);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.ascii?.draw(this.canvas);
  }
}

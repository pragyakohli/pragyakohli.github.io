// Turns any canvas (the 3D scene, a shader study) into ASCII characters on a 2D canvas.
// The source is drawn small, a few pixels per character, and every character cell picks
// its glyph from the brightness found there.

export const RAMP = " .:-=+*#%@"; // empty -> dense
export const FONT = '"JetBrains Mono", ui-monospace, monospace';

// Source pixels per character. A monospace glyph is about 3 wide to 5 tall, so the source keeps square pixels.
const SUB_X = 3, SUB_Y = 5;

export class AsciiView {
  // cell: character height in CSS pixels.
  // ink:  one text colour for every glyph - dark source areas become dense glyphs on `bg`.
  //       Leave it out and each glyph takes its colour from the source - bright areas become dense glyphs on `bg`.
  constructor(canvas, { cell = 13, ink = null, bg = "#000" } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
    this.cell = cell;
    this.ink = ink;
    this.bg = bg;
    this.sample = document.createElement("canvas");
    this.sg = this.sample.getContext("2d", { willReadFrequently: true });
    this.stale = true;
    // the web font changes the character width once it arrives
    document.fonts?.ready.then(() => (this.stale = true));
  }

  // Fits the character grid to the canvas' size on the page. Sets cols/rows and the source size to render at.
  layout() {
    const c = this.canvas, g = this.g;
    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.max(1, Math.floor((c.clientWidth || innerWidth) * dpr));
    const h = Math.max(1, Math.floor((c.clientHeight || innerHeight) * dpr));
    if (!this.stale && c.width === w && c.height === h) return;
    this.stale = false;
    c.width = w;
    c.height = h;
    this.ch = Math.round(this.cell * dpr);
    g.font = `${this.ch}px ${FONT}`;
    g.textBaseline = "top";
    this.cw = g.measureText("M").width;
    this.cols = Math.ceil(w / this.cw);
    this.rows = Math.ceil(h / this.ch);
    this.srcW = this.cols * SUB_X;
    this.srcH = this.rows * SUB_Y;
    this.sample.width = this.cols;
    this.sample.height = this.rows;
  }

  draw(source) {
    const { g, sg, cols, rows, cw, ch, ink } = this;
    const w = this.canvas.width, h = this.canvas.height;
    sg.drawImage(source, 0, 0, cols, rows); // one pixel per character
    const img = sg.getImageData(0, 0, cols, rows);
    const px = img.data;
    const last = RAMP.length - 1;

    g.globalCompositeOperation = "source-over";
    if (ink) {
      g.fillStyle = this.bg;
      g.fillRect(0, 0, w, h);
    } else g.clearRect(0, 0, w, h);
    g.fillStyle = ink || "#fff";

    for (let y = 0; y < rows; y++) {
      let row = "";
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const lum = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
        const d = ink ? Math.min(1, (1 - lum) * 1.25) : Math.pow(lum, 0.55);
        row += RAMP[Math.round(d * last)];
        if (!ink) {
          // the glyph already carries the brightness, so lift the colour itself towards full strength
          const s = (255 * (0.6 + 0.4 * d)) / Math.max(px[i], px[i + 1], px[i + 2], 1);
          px[i] *= s;
          px[i + 1] *= s;
          px[i + 2] *= s;
        }
      }
      g.fillText(row, 0, y * ch);
    }

    if (!ink) {
      // colour the white glyphs with the source colours, then put the background behind them
      sg.putImageData(img, 0, 0);
      g.imageSmoothingEnabled = false;
      g.globalCompositeOperation = "source-in";
      g.drawImage(this.sample, 0, 0, cols, rows, 0, 0, cols * cw, rows * ch);
      g.globalCompositeOperation = "destination-over";
      g.fillStyle = this.bg;
      g.fillRect(0, 0, w, h);
    }
  }
}

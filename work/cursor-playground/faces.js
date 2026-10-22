// The SVG faces: the big mascot (four expressions: sleeping, normal, excited, winking; all drawn at once and shown or hidden by CSS from its
// data-state, so expression changes are smooth transitions) and the small trail balloons (six expressions).
// The look: a softly lit pearl ball with thin hand-drawn ink features and hatched blush; the mood colour shows in his glow and the
// little marks around him, not on his face.
import React from "react";
import htm from "htm";

const html = htm.bind(React.createElement);

// a four-point sparkle, centred on 0,0
const STAR = "M0,-9 C1.2,-2.4 2.4,-1.2 9,0 C2.4,1.2 1.2,2.4 0,9 C-1.2,2.4 -2.4,1.2 -9,0 C-2.4,-1.2 -1.2,-2.4 0,-9 Z";

// a shaded ball: light from the top left, [highlight, body, edge]
const BALLS = {
  pearl: ["#fffef9", "#eee7d8", "#9f9684"],
  lime: ["#f6ffb0", "#d4ef3a", "#9fb81c"],
  lav: ["#e4d9ff", "#a98bff", "#7656e0"],
  cream: ["#ffffff", "#eee7d8", "#bdb3a0"],
};
const ballGradient = (id, [hi, mid, edge]) => html`
  <radialGradient key=${id} id=${`ball-${id}`} cx="36%" cy="30%" r="80%">
    <stop offset="0" stop-color=${hi} /><stop offset="0.5" stop-color=${mid} /><stop offset="1" stop-color=${edge} />
  </radialGradient>`;

// The mascot. `eyesRef` is the group the eyes sit in: the page moves the pupils toward the cursor through two CSS
// variables (--lx, --ly) set on it, so following the pointer never re-renders the face.
// Its <defs> also hold the trail balloons' gradients (the trail only ever exists next to him).
export const Mascot = React.memo(function Mascot({ state, eyesRef }) {
  return html`
    <svg class="mascot" data-state=${state} viewBox="0 0 240 240" role="img" aria-label=${`The mascot is ${state}`}>
      <defs>
        ${Object.entries(BALLS).map(([id, c]) => ballGradient(id, c))}
        <radialGradient id="floor-light">
          <stop offset="0" stop-color="#fff6dd" stop-opacity="0.5" /><stop offset="1" stop-color="#fff6dd" stop-opacity="0" />
        </radialGradient>
      </defs>
      <!-- the pool of light he sits in stays put while he floats and bounces -->
      <ellipse class="floor" cx="120" cy="232" rx="104" ry="11" />
      <g class="m-body">
        <g class="sparkles" aria-hidden="true">
          ${[[24, 62, 0], [214, 50, 1], [220, 190, 2], [20, 176, 3]].map(([x, y, i]) => html`
            <g key=${i} transform=${`translate(${x} ${y})`}><path class="spark" style=${{ "--i": i }} d=${STAR} /></g>`)}
        </g>
        <!-- excited: little "pop" lines above his head -->
        <g class="pop accent" aria-hidden="true">
          <path d="M96,24 L88,8" /><path d="M120,20 L121,2" /><path d="M144,24 L154,9" />
        </g>
        <circle class="head" cx="120" cy="126" r="92" />
        <g class="blush">
          <path d="M64,146 l-4,9 M71,146 l-4,9 M78,146 l-4,9" />
          <path d="M166,146 l-4,9 M173,146 l-4,9 M180,146 l-4,9" />
        </g>

        <path class="brow brow-l line" d="M68,84 Q84,70 102,80" />
        <path class="brow brow-r line" d="M138,80 Q156,70 172,84" />
        <g class="eyes" ref=${eyesRef}>
          ${[90, 150].map((x) => html`
            <g key=${x} class=${x < 120 ? "eye-l" : "eye-r"} transform=${`translate(${x} 112)`}>
              <!-- the position is on this wrapper: a CSS transform on .eye would replace an SVG transform attribute -->
              <g class="eye">
                <g class="eye-open">
                  <circle r="21" class="white line" />
                  <g class="pupil">
                    <circle r="12" class="ink-fill" />
                    <circle class="shine" cx="-4" cy="-4" r="4" />
                    <circle class="shine shine-2" cx="4" cy="4" r="1.8" />
                  </g>
                </g>
              </g>
            </g>`)}
        </g>
        <!-- excited: eyes squeezed into > < -->
        <g class="eyes-squeeze line" aria-hidden="true">
          <path d="M76,100 L98,112 L76,124" /><path d="M164,100 L142,112 L164,124" />
        </g>
        <!-- the wink: the right eye shut into a happy arc -->
        <path class="wink-eye line" d="M138,114 Q151,100 164,114" />
        <g class="eyes-closed line" aria-hidden="true">
          <path d="M74,114 Q90,126 106,114" /><path d="M134,114 Q150,126 166,114" />
          <path d="M78,121 l-4,5 M90,124 l0,6 M102,121 l4,5" /><path d="M138,121 l-4,5 M150,124 l0,6 M162,121 l4,5" />
        </g>

        <path class="mouth mouth-normal line" d="M110,154 Q123,165 136,151" />
        <g class="mouth mouth-excited">
          <path class="ink-fill" d="M98,142 L142,142 Q141,176 120,176 Q99,176 98,142 Z" />
          <path class="tongue" d="M108,166 Q120,156 132,166 Q128,175 120,175 Q112,175 108,166 Z" />
        </g>
        <ellipse class="mouth mouth-sleep line" cx="120" cy="158" rx="6" ry="4.5" />
        <g class="mouth mouth-wink">
          <path class="line" d="M104,150 Q124,170 142,146" />
          <path class="tongue" d="M126,160 Q134,158 140,154 Q143,166 135,169 Q128,170 126,160 Z" />
        </g>
        <!-- winking: two little ticks by the shut eye -->
        <path class="ticks accent" d="M186,64 l10,-6 M190,78 l12,0" />

        <g class="zzz" aria-hidden="true">
          <text x="190" y="56" font-size="22">z</text>
          <text x="208" y="36" font-size="17">z</text>
          <text x="224" y="18" font-size="13">z</text>
        </g>
      </g>
    </svg>`;
});

// the trail balloons: the face for each expression, drawn in a 40×40 box around a ball centred at 20,20
const MINI = {
  happy: html`<circle cx="15" cy="19" r="1.6" class="ink-fill" /><circle cx="25" cy="19" r="1.6" class="ink-fill" /><path d="M14,24 Q20,29 26,24" />`,
  laughing: html`<path d="M12,16 L16,19 L12,22 M28,16 L24,19 L28,22" /><path class="ink-fill" d="M15,24 L25,24 Q24,30 20,30 Q16,30 15,24 Z" />`,
  sleepy: html`<path d="M12,19 Q15,22 18,19 M22,19 Q25,22 28,19" /><path d="M17,26 Q20,28 23,26" />`,
  love: html`<path class="ink-fill" d="M15,21 l-3,-3 a1.8,1.8 0 0 1 3,-2 a1.8,1.8 0 0 1 3,2 Z M25,21 l-3,-3 a1.8,1.8 0 0 1 3,-2 a1.8,1.8 0 0 1 3,2 Z" /><path d="M15,25 Q20,29 25,25" />`,
  surprised: html`<circle cx="15" cy="18" r="1.8" class="ink-fill" /><circle cx="25" cy="18" r="1.8" class="ink-fill" /><ellipse cx="20" cy="26" rx="2.4" ry="3" class="ink-fill" />`,
  sad: html`<circle cx="15" cy="19" r="1.6" class="ink-fill" /><circle cx="25" cy="19" r="1.6" class="ink-fill" /><path d="M15,27 Q20,23 25,27" />`,
};
export const EXPRESSIONS = Object.keys(MINI);

// a glowing balloon on a curly string, trailing a couple of dots
export const MiniFace = ({ expr, tone }) => html`
  <svg class=${`mini ${tone}`} viewBox="0 0 40 40" aria-hidden="true">
    <path class="string" d="M20,33 C18,44 33,42 30,52 C28,58 37,62 45,58" />
    <circle class="dot" cx="48" cy="60" r="1.4" /><circle class="dot" cx="52" cy="64" r="1" />
    <circle class="ball" cx="20" cy="20" r="13" fill=${`url(#ball-${tone})`} />
    ${MINI[expr]}
  </svg>`;

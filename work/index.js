/**
 * work/ - one folder per concept work. This list decides which ones show on the work page, and in what order.
 *
 * To add a work: copy one of the folders, rename and change it, then import it and add it to `works` below.
 * To remove a work: take it out of `works` and delete its folder.
 * Every work has a `title`, a one-line `desc`, the `business` it is for, a short `fit` (why it suits that business)
 * and the `tech` it is made with. The card shows business, fit, then tech.
 * A work is one of two kinds:
 *   a shader (`frag`)                - see soft-body/
 *   a whole page of its own (`page`) - see solar-house/, image-cube/, mirror/, crowd/, decrypt-reveal/,
 *                                    number-walker/, cursor-playground/, roomwell/
 */
import softBody from "./soft-body/soft-body.js";
import imageCube from "./image-cube/image-cube.js";
import roomwell from "./roomwell/roomwell.js";
import solarHouse from "./solar-house/solar-house.js";
import mirror from "./mirror/mirror.js";
import crowd from "./crowd/crowd.js";
import decryptReveal from "./decrypt-reveal/decrypt-reveal.js";
import numberWalker from "./number-walker/number-walker.js";
import cursorPlayground from "./cursor-playground/cursor-playground.js";

export const works = [mirror, imageCube, roomwell, cursorPlayground, numberWalker, solarHouse, crowd, decryptReveal, softBody];

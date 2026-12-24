/**
 * Draws every demo asset (mannequins, garments, editorial shots) as SVG and rasterises to WebP.
 * All artwork shares one 800x1200 body grid, so flat-lays land exactly on the preset mannequins.
 *
 *   node scripts/generate-placeholders.mjs [slug ...]
 *
 * Prints the `overlay` numbers each garment needs in src/data/products.json.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const W = 800;
const H = 1200;
const CX = 400;
const SHOULDER_Y = 272;
const SHOULDER_W = 236;

// ---------------------------------------------------------------- geometry

/** Smooth path through points. A point flagged `1` in slot 2 is a hard corner. */
function smooth(pts, { close = false, move = true, tension = 0.5 } = {}) {
  const n = pts.length;
  const at = (i) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = move ? `M${pts[0][0]},${pts[0][1]}` : "";
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const k = tension / 6;
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${[c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]].map((v) => +v.toFixed(1)).join(",")}`;
  }
  return d + (close ? "Z" : "");
}
const R = (pts) => pts.map(([x, y, c]) => [CX + x, y, c]);
const L = (pts) => pts.map(([x, y, c]) => [CX - x, y, c]);
/** Closed silhouette from its right half (top to bottom), mirrored. */
const mirror = (half) => smooth([...R(half), ...L(half).reverse()], { close: true, tension: 1 });
const shape = (pts, side = 1) => smooth(side > 0 ? R(pts) : L(pts), { close: true, tension: 1 });
const line = (pts, side = 1) => smooth(side > 0 ? R(pts) : L(pts), { tension: 1 });
const both = (fn) => fn(1) + fn(-1);

// ---------------------------------------------------------------- colour

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) =>
  "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const luma = (hex) => rgb(hex).reduce((s, v, i) => s + v * [0.299, 0.587, 0.114][i], 0) / 255;

// ---------------------------------------------------------------- cloth

const WEAVES = {
  twill: `<path d="M-1,1l2,-2M0,6l6,-6M5,7l2,-2" stroke="#000" stroke-width="1.5" opacity=".2"/><path d="M-1,4l5,-5M2,7l5,-5" stroke="#fff" stroke-width=".8" opacity=".16"/>`,
  linen: `<path d="M0,1.5h6M0,4.5h6" stroke="#000" stroke-width=".7" opacity=".15"/><path d="M1.5,0v6M4.5,0v6" stroke="#fff" stroke-width=".7" opacity=".2"/>`,
  fleece: `<circle cx="1.5" cy="1.5" r=".9" fill="#000" opacity=".1"/><circle cx="4.5" cy="4.5" r=".9" fill="#fff" opacity=".1"/>`,
  silk: `<path d="M0,2h6M0,5h6" stroke="#fff" stroke-width=".5" opacity=".1"/>`,
};

/** Bounds of a path built by `smooth`, so filters only run where cloth is. */
function bounds(d) {
  const n = d.match(/-?[\d.]+/g).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

let uid = 0;
/**
 * One panel of cloth: base colour, weave, lit wrinkles, folds, edge falloff, seams.
 * `folds` are [path, width, strength] with positive = highlight, negative = shadow.
 */
function cloth(d, { color, weave, folds = [], details = "", wrinkle = 0.5, freq = "0.006 0.0035", seed = 3, edge = 1 }) {
  const id = `c${++uid}`;
  const box = bounds(d);
  const dark = luma(color) < 0.32;
  const hi = dark ? 0.2 : 0.34;
  const lo = dark ? 0.55 : 0.34;
  return `
  <defs>
    <clipPath id="${id}"><path d="${d}"/></clipPath>
    <pattern id="${id}w" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="scale(.42)">${WEAVES[weave]}</pattern>
    <filter id="${id}l" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${seed}"/>
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.4 0 0 0 0"/>
      <feDiffuseLighting surfaceScale="${dark ? 34 : 26}" diffuseConstant="1.05" lighting-color="#fff"><feDistantLight azimuth="215" elevation="58"/></feDiffuseLighting>
    </filter>
  </defs>
  <g clip-path="url(#${id})">
    <path d="${d}" fill="${color}"/>
    <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" filter="url(#${id}l)" style="mix-blend-mode:soft-light" opacity="${wrinkle}"/>
    ${folds
      .map(
        ([p, w, s]) =>
          `<path d="${p}" fill="none" stroke="${s > 0 ? "#fff" : "#000"}" stroke-width="${w > 10 ? w : w * 1.6}" stroke-linecap="round" opacity="${(Math.abs(s) * (s > 0 ? hi : lo) * (w > 10 ? 2 : 1.25)).toFixed(3)}" filter="url(#b${w > 14 ? 3 : 2})"/>`,
      )
      .join("")}
    <path d="${d}" fill="none" stroke="#000" stroke-width="${34 * edge}" opacity="${lo * 0.75}" filter="url(#b3)"/>
    <path d="${d}" fill="none" stroke="#000" stroke-width="3" opacity="${lo}" filter="url(#b1)"/>
    <path d="${d}" fill="url(#${id}w)"/>
    ${details}
  </g>`;
}
const stitch = (d, color, o = 0.55) =>
  `<path d="${d}" fill="none" stroke="${luma(color) < 0.4 ? mix(color, "#ffffff", 0.45) : mix(color, "#000000", 0.45)}" stroke-width="1.1" stroke-dasharray="4 2.6" opacity="${o}"/>`;
const seam = (d, o = 0.5, w = 1.6) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" opacity="${o}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1" opacity="${o * 0.35}" transform="translate(1.6 1)"/>`;
const button = (x, y, r, color) => `
  <circle cx="${x + 1}" cy="${y + 2}" r="${r + 0.6}" fill="#000" opacity=".45" filter="url(#b1)"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>
  <circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" stroke="#000" stroke-width=".9" opacity=".4"/>
  <path d="M${x - r * 0.8},${y - r * 0.3}a${r},${r} 0 0 1 ${r},${-r * 0.55}" fill="none" stroke="#fff" stroke-width="1.1" opacity=".55"/>
  ${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<circle cx="${x + a * r * 0.24}" cy="${y + b * r * 0.24}" r="${r * 0.11}" fill="#000" opacity=".7"/>`).join("")}`;

const DEFS = `
  <filter id="b1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.3"/></filter>
  <filter id="b2" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="b3" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="11"/></filter>
  <filter id="b4" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="26"/></filter>`;

// ---------------------------------------------------------------- mannequin

const TORSO = [[25, 186], [26, 226], [44, 249], [84, 262], [110, 276], [108, 330], [95, 392], [84, 460], [77, 525], [88, 590], [99, 655], [97, 730], [40, 760, 1], [0, 722, 1]];
const LEG = [[2, 690, 1], [98, 660], [101, 735], [92, 825], [78, 905], [79, 965], [68, 1050], [55, 1108], [58, 1140], [50, 1156], [32, 1154], [29, 1118], [33, 1050], [30, 965], [35, 900], [22, 800], [4, 712]];
const ARM = [[84, 264], [112, 270], [130, 300], [142, 370], [152, 440], [164, 505], [180, 575], [192, 636], [203, 672], [206, 706], [196, 738], [186, 736], [182, 706], [170, 672], [168, 636], [148, 575], [132, 505], [116, 440], [100, 380], [86, 320]];

function mannequin(tone) {
  const dk = mix(tone, "#1a1310", 0.62);
  const body = (d, key) => `
    <clipPath id="${key}"><path d="${d}"/></clipPath>
    <path d="${d}" fill="${tone}"/>
    <g clip-path="url(#${key})">
      <path d="${d}" fill="none" stroke="${dk}" stroke-width="46" opacity=".62" filter="url(#b3)"/>
      <path d="${d}" fill="none" stroke="${dk}" stroke-width="7" opacity=".4" filter="url(#b1)"/>
      <path d="${d}" fill="none" stroke="#fff" stroke-width="10" opacity=".35" transform="translate(9 3)" filter="url(#b2)" style="mix-blend-mode:soft-light"/>
    </g>`;
  const headD = mirror([[2, 66], [28, 73], [45, 98], [48, 128], [44, 160], [32, 188], [14, 205], [2, 209]]);
  return `
    ${both((s) => body(shape(LEG, s), `leg${s + 1}`))}
    ${both((s) => body(shape(ARM, s), `arm${s + 1}`))}
    ${body(mirror(TORSO), "torso")}
    <g fill="none" stroke="${dk}" stroke-linecap="round">
      ${both((s) => `<path d="${line([[14, 262], [48, 264], [92, 274]], s)}" stroke-width="5" opacity=".28" filter="url(#b1)"/>`)}
      ${both((s) => `<path d="${line([[84, 372], [58, 398], [16, 396]], s)}" stroke-width="14" opacity=".22" filter="url(#b2)"/>`)}
      <path d="M400,300V600" stroke-width="7" opacity=".18" filter="url(#b2)"/>
      ${both((s) => `<path d="${line([[86, 640], [48, 700], [8, 726]], s)}" stroke-width="9" opacity=".3" filter="url(#b2)"/>`)}
      ${both((s) => `<path d="${line([[52, 890], [58, 912], [54, 930]], s)}" stroke-width="10" opacity=".25" filter="url(#b2)"/>`)}
      ${both((s) => `<path d="${line([[84, 306], [96, 350], [94, 396]], s)}" stroke-width="6" opacity=".45" filter="url(#b1)"/>`)}
    </g>
    <path d="M372,196Q400,232 428,196V232Q400,252 372,232Z" fill="${dk}" opacity=".5" filter="url(#b2)"/>
    ${body(headD, "head")}
    <g clip-path="url(#head)">
      <path d="M400,112Q397,142 392,158Q400,166 409,160" fill="none" stroke="${dk}" stroke-width="5" opacity=".28" filter="url(#b1)"/>
      <path d="M368,128Q382,121 394,131M406,131Q418,121 432,128" fill="none" stroke="${dk}" stroke-width="8" opacity=".3" filter="url(#b2)"/>
      <path d="M387,181Q400,186 413,181" fill="none" stroke="${dk}" stroke-width="4" opacity=".35" filter="url(#b1)"/>
      <ellipse cx="420" cy="104" rx="20" ry="28" fill="#fff" opacity=".22" filter="url(#b3)"/>
    </g>`;
}

// ---------------------------------------------------------------- garments

const sleeve = (pts, opts) => both((s) => cloth(shape(pts, s), { ...opts, details: opts.details?.(s) ?? "", folds: opts.folds?.(s) ?? [] }));

const GARMENTS = {
  coat(c) {
    const o = { color: c, weave: "twill", freq: "0.005 0.003" };
    const lapelC = mix(c, "#ffffff", 0.05);
    const arms = sleeve(
      [[72, 254], [116, 263], [142, 298], [157, 380], [172, 460], [190, 550], [208, 668, 1], [166, 680, 1], [148, 560], [128, 470], [104, 372], [88, 310]],
      {
        ...o,
        folds: (s) => [
          [line([[128, 330], [150, 430], [174, 560], [192, 670]], s), 16, 0.5],
          [line([[122, 420], [150, 452], [172, 448]], s), 7, -0.55],
          [line([[128, 456], [154, 480], [178, 474]], s), 5, 0.45],
          [line([[132, 482], [156, 506], [184, 502]], s), 6, -0.45],
          [line([[104, 340], [124, 470], [160, 620]], s), 16, -0.6],
        ],
        details: (s) => seam(line([[164, 640], [208, 628]], s), 0.45) + stitch(line([[165, 647], [209, 635]], s), c) + button(CX + s * 196, 652, 5, mix(c, "#000000", 0.45)),
      },
    );
    const body = cloth(
      smooth([...R([[46, 238], [82, 252], [114, 266], [116, 330], [110, 400], [108, 520], [118, 650], [132, 800], [142, 940, 1], [70, 948], [0, 946, 1]]), ...L([[0, 946, 1], [70, 948], [142, 940, 1], [132, 800], [118, 650], [108, 520], [110, 400], [116, 330], [114, 266], [82, 252], [46, 238]]), [CX - 26, 330], [CX - 6, 470, 1], [CX + 30, 330]], { close: true, tension: 1 }),
      {
        ...o,
        folds: [
          ...[1, -1].flatMap((s) => [
            [line([[96, 420], [82, 560], [90, 760], [112, 940]], s), 22, -0.5],
            [line([[62, 560], [64, 720], [78, 940]], s), 20, 0.42],
            [line([[104, 500], [70, 520], [40, 516]], s), 9, -0.4],
          ]),
          [line([[26, 660], [22, 800], [30, 945]]), 14, -0.35],
        ],
        details: `
          <path d="${line([[-34, 500], [-40, 640], [-44, 948]])}" fill="none" stroke="#000" stroke-width="12" opacity=".4" filter="url(#b2)"/>
          ${seam(line([[-32, 480], [-36, 640], [-40, 948]]), 0.75, 2)}${stitch(line([[-24, 484], [-28, 640], [-32, 948]]), c)}
          ${both((s) => {
            const p = shape([[50, 712, 1], [110, 700, 1], [114, 734, 1], [54, 747, 1]], s);
            return `<path d="${p}" fill="#000" opacity=".5" transform="translate(0 6)" filter="url(#b2)"/><path d="${p}" fill="${mix(c, "#000000", 0.1)}"/>${seam(p, 0.5)}${stitch(shape([[55, 717, 1], [106, 706, 1], [109, 730, 1], [59, 741, 1]], s), c, 0.4)}`;
          })}
          ${seam(shape([[-92, 402, 1], [-52, 392, 1], [-51, 401, 1], [-91, 411, 1]]), 0.45)}
          ${[520, 590, 660].map((y) => button(CX + 34, y, 9.5, mix(c, "#1a100a", 0.6)) + button(CX - 62, y, 9.5, mix(c, "#1a100a", 0.6))).join("")}`,
      },
    );
    const lapel = (s) => {
      const pts = s > 0
        ? [[34, 232], [54, 242], [80, 300, 1], [66, 312, 1], [88, 330, 1], [50, 430], [-4, 486, 1], [14, 390], [30, 300]]
        : [[34, 232], [54, 242], [80, 300, 1], [66, 312, 1], [88, 330, 1], [66, 410], [8, 478, 1], [22, 390], [30, 300]];
      const d = shape(pts, s);
      return `<path d="${d}" fill="#000" opacity=".6" transform="translate(${s * 5} 8)" filter="url(#b2)"/>` +
        cloth(d, { ...o, color: lapelC, edge: 0.4, details: stitch(shape(pts.map(([x, y, k]) => [x * 0.93 + 2, y * 0.985 + 5, k]), s), c, 0.4) + seam(line([[66, 312], [32, 296]], s), 0.6), folds: [[line([[40, 260], [48, 340], [28, 430]], s), 12, 0.4]] });
    };
    return arms + body + lapel(-1) + lapel(1);
  },

  shirt(c) {
    const o = { color: c, weave: "linen", wrinkle: 0.62, freq: "0.009 0.006", seed: 8 };
    const arms = sleeve([[74, 254], [116, 264], [146, 300], [166, 376], [176, 444, 1], [114, 460, 1], [102, 380], [90, 316]], {
      ...o,
      folds: (s) => [
        [line([[98, 330], [116, 400], [130, 456]], s), 14, -0.55],
        [line([[132, 310], [150, 380], [160, 446]], s), 12, 0.6],
        [line([[104, 372], [130, 366], [150, 340]], s), 6, -0.4],
      ],
      details: (s) => stitch(line([[112, 448], [178, 432]], s), c, 0.7),
    });
    const body = cloth(
      smooth([...R([[44, 240], [82, 253], [116, 266], [118, 330], [112, 400], [112, 520], [117, 640], [117, 690, 1], [70, 712], [0, 718]]), ...L([[70, 712], [117, 690, 1], [117, 640], [112, 520], [112, 400], [118, 330], [116, 266], [82, 253], [44, 240]]), [CX - 22, 300], [CX, 350, 1], [CX + 22, 300]], { close: true, tension: 1 }),
      {
        ...o,
        folds: [
          ...[1, -1].flatMap((s) => [
            [line([[104, 372], [74, 430], [66, 560], [78, 700]], s), 18, -0.5],
            [line([[84, 420], [90, 560], [98, 690]], s), 14, 0.5],
            [line([[40, 380], [36, 520], [44, 700]], s), 16, 0.35],
            [line([[106, 600], [80, 616], [54, 606]], s), 6, -0.4],
            [line([[108, 280], [80, 330], [40, 350]], s), 8, -0.25],
          ]),
        ],
        details: `
          ${seam(line([[-12, 344], [-12, 530], [-13, 722]]), 0.45)}${stitch(line([[10, 340], [10, 530], [10, 722]]), c)}
          ${stitch(line([[-116, 682], [-70, 704], [0, 710], [70, 704], [116, 682]]), c, 0.7)}
          <path d="${shape([[42, 378, 1], [90, 376, 1], [90, 432, 1], [66, 446, 1], [42, 434, 1]])}" fill="#fff" opacity=".06"/>
          ${seam(shape([[42, 378, 1], [90, 376, 1], [90, 432, 1], [66, 446, 1], [42, 434, 1]]), 0.4)}${stitch(line([[42, 390], [90, 388]]), c)}
          ${[385, 455, 525, 595, 665].map((y) => button(CX - 1, y, 5.6, "#e9e2d2")).join("")}`,
      },
    );
    const collar = both((s) => {
      const pts = [[30, 226], [46, 238], [74, 296, 1], [30, 330, 1], [2, 352, 1], [18, 300], [27, 262]];
      const d = shape(pts, s);
      return `<path d="${d}" fill="#000" opacity=".45" transform="translate(${s * 3} 6)" filter="url(#b2)"/>` +
        cloth(d, { ...o, color: mix(c, "#ffffff", 0.08), edge: 0.35, details: stitch(shape([[33, 236], [44, 244], [68, 294, 1], [30, 322, 1], [10, 340, 1], [22, 300], [30, 262]], s), c, 0.6), folds: [[line([[38, 246], [50, 290]], s), 9, 0.5]] });
    });
    return arms + body + collar;
  },

  kurta(c) {
    const gold = "#c9a45c";
    const o = { color: c, weave: "silk", wrinkle: 0.55, freq: "0.007 0.0025", seed: 12 };
    const motif = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${gold}" stroke-width="1.3"><path d="M0,-8Q6,-2 0,7Q-6,-2 0,-8Z" fill="${gold}" fill-opacity=".45"/><path d="M0,7V13M-9,3Q-5,-3 -2,4M9,3Q5,-3 2,4"/></g>`;
    const arms = sleeve([[74, 253], [114, 264], [140, 300], [154, 380], [170, 470], [188, 560], [206, 652, 1], [163, 664, 1], [146, 566], [124, 472], [102, 378], [88, 312]], {
      ...o,
      folds: (s) => [
        [line([[126, 320], [148, 430], [174, 560], [190, 650]], s), 13, 0.6],
        [line([[102, 350], [126, 470], [158, 630]], s), 14, -0.6],
        [line([[122, 436], [146, 464], [168, 456]], s), 6, -0.5],
        [line([[136, 520], [158, 540], [182, 530]], s), 5, -0.4],
      ],
      details: (s) => `
        <path d="${shape([[158, 620, 1], [204, 608, 1], [212, 652, 1], [164, 666, 1]], s)}" fill="${gold}" opacity=".22"/>
        ${[616, 654].map((y) => `<path d="${line([[150, y + 6], [214, y - 9]], s)}" fill="none" stroke="${gold}" stroke-width="2.2"/>`).join("")}
        ${[0, 1, 2, 3].map((i) => motif(CX + s * (167 + i * 12), 640 - i * 3, 0.62)).join("")}`,
    });
    const body = cloth(
      mirror([[0, 252], [30, 240], [46, 240], [82, 252], [114, 265], [114, 330], [106, 400], [102, 520], [114, 650], [125, 780], [134, 900, 1], [66, 907], [0, 908]]),
      {
        ...o,
        folds: [
          ...[1, -1].flatMap((s) => [
            [line([[100, 380], [78, 520], [84, 720], [100, 905]], s), 18, -0.45],
            [line([[52, 480], [50, 680], [62, 905]], s), 16, 0.5],
            [line([[30, 620], [28, 760], [34, 905]], s), 10, -0.32],
            [line([[106, 590], [112, 740], [120, 900]], s), 9, 0.4],
          ]),
        ],
        details: `
          ${both((s) => seam(line([[112, 664], [122, 780], [126, 900]], s), 0.6))}
          <path d="${mirror([[0, 256], [24, 250], [34, 262], [30, 420], [0, 462, 1]])}" fill="${gold}" opacity=".16"/>
          <path d="${mirror([[0, 256], [24, 250], [34, 262], [30, 420], [0, 462, 1]])}" fill="none" stroke="${gold}" stroke-width="2"/>
          <path d="${mirror([[0, 262], [20, 257], [28, 266], [25, 414], [0, 450, 1]])}" fill="none" stroke="${gold}" stroke-width=".9" stroke-dasharray="1.5 3"/>
          ${[290, 316, 342, 368, 394, 418].map((y) => motif(CX - 18, y, 0.72) + motif(CX + 18, y, 0.72)).join("")}
          ${seam("M400,258V440", 0.55)}
          ${[276, 310, 344, 378, 412].map((y) => button(CX, y, 4.4, gold)).join("")}
          <path d="${line([[-140, 878], [-66, 888], [0, 886], [66, 888], [140, 878]])}" fill="none" stroke="${gold}" stroke-width="2.4"/>
          <path d="${line([[-140, 890], [-66, 900], [0, 898], [66, 900], [140, 890]])}" fill="none" stroke="${gold}" stroke-width="1"/>
          ${Array.from({ length: 13 }, (_, i) => motif(CX - 120 + i * 20, 866 + (Math.abs(i - 6) > 4 ? -2 : 3), 0.8)).join("")}`,
      },
    );
    const collarD = smooth([...R([[31, 218], [36, 246], [18, 262], [3, 266, 1], [3, 246, 1], [18, 238]]), ...[]], { close: true, tension: 1 });
    const collarL = smooth(L([[31, 218], [36, 246], [18, 262], [3, 266, 1], [3, 246, 1], [18, 238]]), { close: true, tension: 1 });
    const collar = [collarD, collarL].map((d) => cloth(d, { ...o, edge: 0.25, details: `<path d="${d}" fill="none" stroke="${gold}" stroke-width="3.4"/>` })).join("");
    return arms + body + collar;
  },

  hoodie(c) {
    const o = { color: c, weave: "fleece", wrinkle: 0.7, freq: "0.008 0.006", seed: 21 };
    const rib = (d, step = 5, vertical = true) => {
      const id = `r${++uid}`;
      return `<pattern id="${id}" width="${step}" height="${step}" patternUnits="userSpaceOnUse"${vertical ? "" : ` patternTransform="rotate(-14)"`}><path d="M1,0V${step}" stroke="#000" stroke-width="1.6" opacity=".34"/><path d="M3.2,0V${step}" stroke="#fff" stroke-width="1" opacity=".13"/></pattern><path d="${d}" fill="url(#${id})"/>`;
    };
    const hoodBack = cloth(mirror([[0, 190], [34, 194], [58, 218], [66, 252], [40, 286], [0, 300]]), { ...o, color: mix(c, "#000000", 0.42) });
    const arms = sleeve([[70, 262], [122, 272], [156, 320], [176, 410], [196, 500], [212, 580], [222, 634], [212, 684, 1], [174, 692, 1], [159, 646], [146, 580], [124, 490], [106, 400], [92, 320]], {
      ...o,
      folds: (s) => [
        [line([[140, 330], [166, 440], [190, 560], [200, 640]], s), 20, 0.5],
        [line([[104, 370], [130, 500], [168, 640]], s), 18, -0.55],
        [line([[126, 440], [152, 470], [184, 456]], s), 8, -0.55],
        [line([[140, 508], [166, 530], [200, 512]], s), 8, -0.5],
        [line([[152, 580], [180, 600], [212, 584]], s), 8, -0.45],
        [line([[134, 474], [160, 498], [190, 484]], s), 7, 0.4],
        [line([[162, 624], [190, 636], [220, 622]], s), 9, -0.6],
      ],
      details: (s) => {
        const d = shape([[158, 648, 1], [224, 632, 1], [218, 686, 1], [170, 698, 1]], s);
        return `<path d="${d}" fill="#000" opacity=".12"/>${rib(d)}${seam(line([[156, 650], [226, 633]], s), 0.55)}`;
      },
    });
    const body = cloth(
      mirror([[0, 296], [40, 274], [78, 262], [120, 272], [130, 340], [128, 420], [130, 540], [134, 636], [122, 694, 1], [60, 699], [0, 700]]),
      {
        ...o,
        folds: [
          ...[1, -1].flatMap((s) => [
            [line([[118, 390], [92, 470], [96, 640]], s), 20, -0.45],
            [line([[70, 340], [64, 440], [70, 520]], s), 22, 0.35],
            [line([[126, 600], [96, 632], [60, 630]], s), 9, -0.5],
            [line([[124, 570], [104, 596], [84, 600]], s), 8, 0.35],
          ]),
        ],
        details: `
          <path d="${mirror([[0, 646], [70, 646], [140, 640, 1], [130, 704, 1], [0, 704]])}" fill="#000" opacity=".12"/>
          ${rib(mirror([[0, 646], [70, 646], [140, 640, 1], [130, 704, 1], [0, 704]]))}${seam(line([[-140, 640], [-70, 646], [0, 646], [70, 646], [140, 640]]), 0.6)}
          <path d="${mirror([[0, 530, 1], [48, 530, 1], [82, 598, 1], [82, 645, 1], [0, 646, 1]])}" fill="#fff" opacity=".035"/>
          <path d="${mirror([[0, 530, 1], [48, 530, 1], [82, 598, 1], [82, 645, 1], [0, 646, 1]])}" fill="none" stroke="#000" stroke-width="9" opacity=".4" filter="url(#b2)"/>
          ${seam(mirror([[0, 530, 1], [48, 530, 1], [82, 598, 1], [82, 645, 1], [0, 646, 1]]), 0.6)}
          ${both((s) => stitch(line([[43, 536], [76, 600], [76, 644]], s), c))}
          ${both((s) => seam(line([[120, 274], [110, 340], [112, 400]], s), 0.4))}
          <rect x="${CX + 46}" y="400" width="30" height="15" fill="#d9cfb8"/><path d="M${CX + 51},408h20" stroke="#222" stroke-width="2"/>`,
      },
    );
    const hood = both((s) => {
      const d = shape([[30, 200], [56, 206], [76, 240], [74, 278], [40, 306], [2, 330, 1], [0, 306], [26, 286], [42, 256], [38, 224]], s);
      return `<path d="${d}" fill="#000" opacity=".55" transform="translate(0 9)" filter="url(#b2)"/>` + cloth(d, { ...o, edge: 0.55, color: mix(c, "#ffffff", 0.03), details: stitch(line([[36, 206], [50, 240], [42, 276], [8, 312]], s), c, 0.6), folds: [[line([[52, 222], [64, 256], [36, 296]], s), 10, 0.55]] });
    });
    const cords = both((s) => {
      const d = line([[13, 312], [17, 360], [14, 420 + s * 8]], s);
      return `<path d="${d}" fill="none" stroke="#000" stroke-width="6" opacity=".45" transform="translate(3 4)" filter="url(#b1)"/><path d="${d}" fill="none" stroke="#e4dbc6" stroke-width="4.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#000" stroke-width="4.4" stroke-dasharray="1 3" opacity=".22"/><circle cx="${CX + s * 13}" cy="314" r="4.6" fill="#b9a77e" stroke="#000" stroke-opacity=".5"/>`;
    });
    return hoodBack + arms + body + hood + cords;
  },

  dress(c) {
    const gold = "#d2b170";
    const o = { color: c, weave: "silk", wrinkle: 0.5, freq: "0.008 0.0018", seed: 5 };
    const paisley = (x, y, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" stroke="${gold}" fill="none" stroke-width="1.4"><path d="M0,11C-10,10 -11,-3 -2,-8C4,-12 10,-9 8,-15C15,-7 11,11 0,11Z" fill="${gold}" fill-opacity=".4"/><circle cx="1" cy="2" r="3.2"/></g>`;
    const arms = sleeve([[74, 253], [112, 263], [136, 298], [150, 376], [164, 452], [182, 556, 1], [140, 568, 1], [124, 476], [102, 380], [88, 312]], {
      ...o,
      folds: (s) => [
        [line([[122, 310], [144, 420], [166, 550]], s), 12, 0.6],
        [line([[100, 350], [122, 460], [142, 560]], s), 13, -0.55],
        [line([[118, 420], [140, 446], [160, 436]], s), 6, -0.45],
      ],
      details: (s) => `${[530, 556].map((y) => `<path d="${line([[126, y + 7], [190, y - 7]], s)}" fill="none" stroke="${gold}" stroke-width="2.2"/>`).join("")}${[0, 1, 2].map((i) => paisley(CX + s * (145 + i * 14), 546 - i * 3, 0.55)).join("")}`,
    });
    const hem = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 10 - 1;
      hem.push([t * 258, 1066 + (1 - t * t) * 18 + (i % 2 ? 5 : -4)]);
    }
    const half = [[42, 240], [80, 252], [112, 264], [110, 330], [96, 400], [86, 470], [84, 512], [118, 640], [170, 800], [222, 950]];
    const skirtD = smooth([...R(half), ...R([...hem].reverse()), ...L([...half].reverse()), [CX - 36, 300], [CX, 326], [CX + 36, 300]], { close: true, tension: 1 });
    const kali = [-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1];
    const body = cloth(skirtD, {
      ...o,
      folds: [
        ...kali.flatMap((k, i) => [
          [line([[k * 74, 522], [k * 128, 760], [k * 246, 1080]]), 15, i % 2 ? -0.5 : -0.36],
          [line([[k * 74 + 9, 540], [k * 128 + 16, 780], [k * 246 + 24, 1080]]), 11, 0.5],
        ]),
        ...[1, -1].flatMap((s) => [
          [line([[98, 330], [76, 400], [70, 505]], s), 16, -0.4],
          [line([[48, 360], [44, 430], [46, 505]], s), 16, 0.4],
        ]),
      ],
      details: `
        ${[1020, 1052].map((y, i) => `<path d="${smooth(R(hem.map(([x, hy]) => [x * (i ? 0.985 : 0.955), hy - (1066 - y) + 0])), { tension: 1 })}" fill="none" stroke="${gold}" stroke-width="${i ? 3 : 1.4}"/>`).join("")}
        ${Array.from({ length: 17 }, (_, i) => { const t = (i - 8) / 8; return paisley(CX + t * 236, 1036 + (1 - t * t) * 17, 0.92, t * -16); }).join("")}
        ${Array.from({ length: 34 }, (_, i) => { const r = i * 2.399; const y = 580 + ((i * 97) % 400); const w = 60 + (y - 520) * 0.27; return `<circle cx="${CX + Math.sin(r * 3.1) * w}" cy="${y}" r="2.1" fill="${gold}" opacity=".85"/>`; }).join("")}
        <path d="${line([[-88, 498], [0, 508], [88, 498]])}" fill="none" stroke="${gold}" stroke-width="2"/><path d="${line([[-88, 520], [0, 530], [88, 520]])}" fill="none" stroke="${gold}" stroke-width="2"/>
        <path d="${line([[-88, 509], [0, 519], [88, 509]])}" fill="none" stroke="${gold}" stroke-width="13" opacity=".28"/>
        ${Array.from({ length: 9 }, (_, i) => paisley(CX - 72 + i * 18, 518 - Math.abs(i - 4) * 1.6, 0.5)).join("")}
        <path d="${line([[-40, 246], [-44, 300], [0, 344], [44, 300], [40, 246]])}" fill="none" stroke="${gold}" stroke-width="20" opacity=".22"/>
        <path d="${line([[-54, 250], [-56, 304], [0, 358], [56, 304], [54, 250]])}" fill="none" stroke="${gold}" stroke-width="1.8"/>
        ${[[-46, 276, 20], [-42, 306, 40], [-22, 331, 60], [0, 342, 0], [22, 331, -60], [42, 306, -40], [46, 276, -20]].map(([x, y, r]) => paisley(CX + x, y, 0.62, r)).join("")}`,
    });
    return arms + body;
  },

  trouser(c) {
    const o = { color: c, weave: "twill", wrinkle: 0.62, freq: "0.008 0.004", seed: 31 };
    const leg = both((s) =>
      cloth(shape([[0, 560, 1], [84, 556, 1], [102, 640], [116, 760], [124, 900], [130, 1040], [134, 1128, 1], [82, 1136], [26, 1130, 1], [22, 1000], [14, 860], [0, 742, 1]], s), {
        ...o,
        folds: [
          [line([[52, 590], [66, 760], [74, 940], [80, 1130]], s), 16, 0.55],
          [line([[28, 760], [40, 900], [44, 1125]], s), 18, -0.45],
          [line([[98, 680], [102, 860], [112, 1120]], s), 16, -0.35],
          [line([[8, 726], [44, 700], [84, 690]], s), 9, -0.5],
          [line([[10, 748], [44, 738], [70, 742]], s), 7, -0.4],
          [line([[24, 1040], [60, 1062], [120, 1046]], s), 8, -0.45],
          [line([[24, 1080], [70, 1098], [126, 1084]], s), 8, -0.4],
          [line([[24, 900], [58, 914], [96, 900]], s), 8, -0.35],
        ],
        details: `
          ${seam(line([[30, 600], [36, 660], [40, 700]], s), 0.45)}
          ${seam(line([[84, 604], [62, 600], [56, 592]], s), 0)}${seam(line([[56, 594], [92, 660]], s), 0.6)}${stitch(line([[51, 598], [88, 664]], s), c)}
          ${(() => {
            const p = shape([[76, 782, 1], [124, 776, 1], [130, 884, 1], [82, 892, 1]], s);
            const f = shape([[73, 776, 1], [125, 770, 1], [127, 804, 1], [75, 812, 1]], s);
            return `<path d="${p}" fill="#000" opacity=".5" transform="translate(${-s * 4} 6)" filter="url(#b2)"/><path d="${p}" fill="${mix(c, "#ffffff", 0.05)}"/>${seam(p, 0.5)}${seam(line([[100, 806], [105, 888]], s), 0.35)}<path d="${f}" fill="#000" opacity=".45" transform="translate(0 5)" filter="url(#b1)"/><path d="${f}" fill="${mix(c, "#ffffff", 0.07)}"/>${seam(f, 0.55)}${stitch(shape([[78, 781, 1], [121, 775, 1], [122, 799, 1], [80, 806, 1]], s), c)}${button(CX + s * 101, 797, 4.6, mix(c, "#000000", 0.5))}`;
          })()}
          ${stitch(line([[24, 1118], [82, 1124], [134, 1116]], s), c, 0.7)}`,
      }),
    );
    const band = cloth(mirror([[0, 540, 1], [82, 536, 1], [86, 566, 1], [0, 572, 1]]), {
      ...o,
      edge: 0.25,
      details: `${stitch(line([[-86, 543], [0, 547], [86, 543]]), c)}${stitch(line([[-88, 560], [0, 566], [88, 560]]), c)}${[-62, -30, 30, 62].map((x) => `<rect x="${CX + x - 5}" y="536" width="10" height="36" fill="${mix(c, "#ffffff", 0.06)}" stroke="#000" stroke-opacity=".5"/>`).join("")}${button(CX, 555, 6.4, "#8d7a54")}`,
    });
    return leg + `<path d="M400,570V738" stroke="#000" stroke-width="7" opacity=".5" filter="url(#b2)"/>${seam("M400,572V740", 0.6)}${stitch("M414,574V660Q412,690 402,704", c)}` + band;
  },

  /** Styling layer for lookbook shots only. */
  tee(c) {
    const o = { color: c, weave: "fleece", wrinkle: 0.5, seed: 40 };
    return sleeve([[74, 252], [106, 262], [130, 300], [148, 400, 1], [106, 410, 1], [90, 316]], { ...o, folds: (s) => [[line([[100, 340], [116, 404]], s), 12, -0.5]] }) +
      cloth(mirror([[0, 262], [34, 240], [76, 252], [110, 266], [110, 340], [100, 420], [84, 520], [82, 556, 1], [0, 560]]), {
        ...o,
        folds: [1, -1].flatMap((s) => [[line([[92, 400], [66, 520], [78, 690]], s), 16, -0.45], [line([[46, 340], [40, 480], [50, 690]], s), 14, 0.35]]),
        details: seam(line([[-38, 246], [0, 274], [38, 246]]), 0.4),
      });
  },
};

// ---------------------------------------------------------------- catalogue

const CATALOG = [
  { slug: "margalla-overcoat", draw: "coat", wall: "#b9b3a4", detail: [330, 280, 220], tone: "#cdb79c", under: [["trouser", "#2b2a2b"], ["tee", "#e6dfd0"]], colors: { camel: "#a67f52", charcoal: "#3a3a3d", olive: "#5b5d45" } },
  { slug: "noor-zari-kurta", draw: "kurta", wall: "#a9ad9c", detail: [300, 240, 200], tone: "#a87f5f", under: [["trouser", "#e4dccb"]], colors: { ivory: "#e9e0cd", bottle: "#234238", maroon: "#5d2029" } },
  { slug: "indus-linen-shirt", draw: "shirt", wall: "#cfc5b2", detail: [320, 240, 200], tone: "#8a6248", under: [["trouser", "#4b4640"]], colors: { sage: "#93a088", chalk: "#ece7dc", indigo: "#34435e" } },
  { slug: "saddar-boxy-hoodie", draw: "hoodie", wall: "#9d9a93", detail: [310, 260, 210], tone: "#cdb79c", under: [["trouser", "#57564a"]], colors: { graphite: "#3b3c3e", clay: "#a4613f", oat: "#d8cbb2" } },
  { slug: "mehr-silk-anarkali", draw: "dress", wall: "#c0aa98", detail: [300, 260, 220], tone: "#a87f5f", under: [], colors: { emerald: "#1f5146", rosewood: "#7f3541", midnight: "#262c48" } },
  { slug: "kharadar-cargo-trouser", draw: "trouser", wall: "#aaa693", detail: [390, 700, 190], tone: "#8a6248", under: [["tee", "#e6dfd0"]], underLast: true, colors: { moss: "#5f6247", sand: "#c0a983", ink: "#2d2e33" } },
];

const PRESETS = [
  { id: "form-sand", tone: "#cdb79c", wall: "#bdb6a8" },
  { id: "form-umber", tone: "#8a6248", wall: "#c9bfae" },
  { id: "form-chestnut", tone: "#a87f5f", wall: "#a9ad9f" },
];

const svg = (inner, viewBox = `0 0 ${W} ${H}`, w = W, h = H) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox}"><defs>${DEFS}</defs>${inner}</svg>`);

const studio = (wall, inner) => `
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(wall, "#ffffff", 0.32)}"/><stop offset=".6" stop-color="${wall}"/><stop offset="1" stop-color="${mix(wall, "#000000", 0.3)}"/></linearGradient>
    <linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="40" y1="420" x2="560" y2="240"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(wall, "#000000", 0.2)}"/><stop offset="1" stop-color="${mix(wall, "#ffffff", 0.12)}"/></linearGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .5 0 0 0 0"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#wall)"/>
  <rect width="${W}" height="${H}" fill="url(#beam)"/>
  <rect y="1060" width="${W}" height="140" fill="url(#floor)"/><rect y="1040" width="${W}" height="36" fill="${mix(wall, "#000000", 0.14)}" opacity=".6" filter="url(#b3)"/>
  <path d="M330,1160L470,1160L760,1010L720,560L560,300L470,420Z" fill="#000" opacity=".2" filter="url(#b4)"/>
  <ellipse cx="404" cy="1158" rx="150" ry="15" fill="#000" opacity=".5" filter="url(#b3)"/>
  ${inner}
  <rect width="${W}" height="${H}" filter="url(#grain)" opacity=".1"/>`;

const webp = (buf, file, quality = 84) => sharp(buf).webp({ quality, alphaQuality: 90, effort: 5 }).toFile(file);

async function product(p) {
  const dir = path.join(ROOT, "public/products", p.slug);
  await mkdir(dir, { recursive: true });
  let overlay;
  await Promise.all(
    Object.entries(p.colors).map(async ([name, hex]) => {
      const garment = GARMENTS[p.draw](hex);
      const { data, info } = await sharp(svg(garment)).png().toBuffer({ resolveWithObject: true })
        .then((r) => sharp(r.data).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true }));
      await webp(data, path.join(dir, `${name}-flat.webp`), 88);
      overlay = {
        widthRatio: +(info.width / SHOULDER_W).toFixed(3),
        topOffset: +((-info.trimOffsetTop - SHOULDER_Y) / SHOULDER_W).toFixed(3),
      };
      const under = p.under.map(([k, col]) => GARMENTS[k](col)).join("");
      const dressed = mannequin(p.tone) + (p.underLast ? under + garment : under + garment);
      await webp(svg(studio(p.wall, dressed)), path.join(dir, `${name}-model.webp`), 80);
      const [x, y, s] = p.detail;
      await webp(svg(studio(p.wall, dressed), `${x} ${y} ${s} ${s * 1.25}`, 800, 1000), path.join(dir, `${name}-detail.webp`), 78);
    }),
  );
  console.log(p.slug, JSON.stringify(overlay));
}

const only = process.argv.slice(2);
await mkdir(path.join(ROOT, "public/models"), { recursive: true });
await Promise.all([
  ...CATALOG.filter((p) => !only.length || only.includes(p.slug)).map(product),
  ...PRESETS.filter((p) => !only.length || only.includes(p.id)).flatMap((p) => [
    webp(svg(studio(p.wall, mannequin(p.tone))), path.join(ROOT, "public/models", `${p.id}.webp`), 82),
    webp(svg(mannequin(p.tone)), path.join(ROOT, "public/models", `${p.id}-cutout.webp`), 88),
  ]),
]);

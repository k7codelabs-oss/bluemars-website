'use strict';
// Generates the line-art used by the site:
//   views/site/partials/hero-model.ejs  isometric steel building in the hero card (styled by site.css)
//   public/img/bg/*.svg                 blueprint drawings used as default page backgrounds
//   public/img/software/*.svg           software badges for the stats strip
// Run: node scripts/generate-art.js
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const r1 = (n) => Math.round(n * 10) / 10;

// ---- Isometric helpers -------------------------------------------------------
const C = Math.cos(Math.PI / 6), S = 0.5;
function iso(scale) {
  return ([x, y, z]) => [(x - y) * C * scale, (x + y) * S * scale - z * scale];
}

/** Collects line segments per layer and writes compact <path> data. */
class Sketch {
  constructor(project) { this.p = project; this.layers = new Map(); this.points = []; this.circles = new Map(); this.polys = new Map(); this.texts = []; }
  line(layer, a, b) {
    const A = this.p(a), B = this.p(b);
    if (!this.layers.has(layer)) this.layers.set(layer, []);
    this.layers.get(layer).push([A, B]);
    this.points.push(A, B);
  }
  poly(layer, pts) {
    const P = pts.map(this.p);
    if (!this.polys.has(layer)) this.polys.set(layer, []);
    this.polys.get(layer).push(P);
    this.points.push(...P);
  }
  dot(layer, a, r = 3) {
    const A = this.p(a);
    if (!this.circles.has(layer)) this.circles.set(layer, []);
    this.circles.get(layer).push([A, r]);
    this.points.push(A);
  }
  text(layer, a, str, dy = 0) { const A = this.p(a); this.texts.push([layer, A, str, dy]); this.points.push(A); }
  bounds(pad) {
    const xs = this.points.map((q) => q[0]), ys = this.points.map((q) => q[1]);
    return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
  }
  d(segs, o) { return segs.map(([a, b]) => `M${r1(a[0] - o.x)} ${r1(a[1] - o.y)}L${r1(b[0] - o.x)} ${r1(b[1] - o.y)}`).join(''); }
}

// ---- Hero building -----------------------------------------------------------
function heroBuilding() {
  const s = new Sketch(iso(13));
  const X = [0, 6, 12, 18, 24], Y = [0, 6, 12], Z = [0, 4.2, 8.4, 12.6];
  const top = Z[Z.length - 1];

  // Ground grid with grid lines extended past the building
  for (const x of X) s.line('ground', [x, -3, 0], [x, 15, 0]);
  for (const y of Y) s.line('ground', [-3, y, 0], [27, y, 0]);
  X.forEach((x, i) => s.text('label', [x, 16.4, 0], String(i + 1), 4));
  Y.forEach((y, i) => s.text('label', [28.4, y, 0], 'ABC'[i], 4));

  // Floor decks (soft fill) on level 1 and 2, one bay each
  s.poly('deck', [[0, 0, Z[1]], [12, 0, Z[1]], [12, 6, Z[1]], [0, 6, Z[1]]]);
  s.poly('deck', [[6, 6, Z[2]], [24, 6, Z[2]], [24, 12, Z[2]], [6, 12, Z[2]]]);

  // Joists every 1.5 m on the two suspended floors
  for (const z of [Z[1], Z[2]]) {
    for (let x = 1.5; x < 24; x += 1.5) if (x % 6) s.line('joist', [x, 0, z], [x, 12, z]);
  }

  // Columns + base plates
  for (const x of X) for (const y of Y) {
    s.line('col', [x, y, 0], [x, y, top]);
    s.poly('plate', [[x - .5, y - .5, 0], [x + .5, y - .5, 0], [x + .5, y + .5, 0], [x - .5, y + .5, 0]]);
  }

  // Beams on every level
  for (const z of Z.slice(1)) {
    for (const y of Y) s.line('beam', [0, y, z], [24, y, z]);
    for (const x of X) s.line('beam', [x, 0, z], [x, 12, z]);
  }

  // Vertical bracing: X on the front face, chevrons on the sides
  const xBrace = (a, b, z0, z1) => { s.line('brace', [...a, z0], [...b, z1]); s.line('brace', [...b, z0], [...a, z1]); };
  xBrace([6, 0], [12, 0], 0, Z[1]); xBrace([6, 0], [12, 0], Z[1], Z[2]); xBrace([18, 0], [24, 0], Z[2], top);
  const chevron = (x, y0, y1, z0, z1) => { const ym = (y0 + y1) / 2; s.line('brace', [x, y0, z0], [x, ym, z1]); s.line('brace', [x, y1, z0], [x, ym, z1]); };
  chevron(24, 0, 6, 0, Z[1]); chevron(24, 6, 12, Z[1], Z[2]); chevron(0, 6, 12, 0, Z[1]); chevron(0, 0, 6, Z[2], top);

  // Roof: pitched Pratt trusses across Y at every grid line, purlins along X
  const rise = 3, panels = 6;
  for (const x of X) {
    const tc = (y) => top + rise * (1 - Math.abs(y - 6) / 6);
    s.line('truss', [x, 0, top], [x, 6, top + rise]); s.line('truss', [x, 6, top + rise], [x, 12, top]);
    for (let i = 1; i < panels; i++) {
      const y = (12 / panels) * i;
      s.line('truss', [x, y, top], [x, y, tc(y)]);
      const yn = y < 6 ? y + 2 : y - 2;
      if (i !== panels / 2) s.line('truss', [x, y, top], [x, yn, tc(yn)]);
    }
  }
  for (let y = 0; y <= 12; y += 2) {
    const z = top + rise * (1 - Math.abs(y - 6) / 6);
    s.line(y === 6 ? 'truss' : 'purlin', [0, y, z], [24, y, z]);
  }

  // External stair on the front face up to a landing at level 1 (misc steel)
  const y0 = 12.8, y1 = 14.2, xs = 0.6, xe = 6, zt = Z[1], n = 11;
  for (const y of [y0, y1]) s.line('stair', [xs, y, 0], [xe, y, zt]);
  for (let i = 1; i <= n; i++) { const t = i / n; s.line('stair', [xs + (xe - xs) * t, y0, zt * t], [xs + (xe - xs) * t, y1, zt * t]); }
  s.poly('deck', [[xe, 12, zt], [9, 12, zt], [9, y1, zt], [xe, y1, zt]]);
  for (const [a, b] of [[[xe, y1, zt], [9, y1, zt]], [[9, 12, zt], [9, y1, zt]], [[9, y1, 0], [9, y1, zt]], [[xe, y1, 0], [xe, y1, zt]]]) s.line('stair', a, b);
  for (const y of [y1]) {
    s.line('rail', [xs, y, 1.1], [xe, y, zt + 1.1]); s.line('rail', [xe, y, zt + 1.1], [9, y, zt + 1.1]);
    for (let i = 0; i <= 4; i++) { const t = i / 4, x = xs + (xe - xs) * t; s.line('rail', [x, y, zt * t], [x, y, zt * t + 1.1]); }
    for (const x of [7.5, 9]) s.line('rail', [x, y, zt], [x, y, zt + 1.1]);
  }

  // Connection nodes
  for (const z of Z.slice(1)) for (const x of X) for (const y of Y) s.dot('nodes', [x, y, z], 2.6);
  for (const x of X) s.dot('nodes', [x, 6, top + rise], 2.6);

  const b = s.bounds(14);
  const layer = (name, extra = '') => s.layers.has(name) ? `  <path class="m-${name}" d="${s.d(s.layers.get(name), b)}" pathLength="1"${extra}/>\n` : '';
  const polys = (name) => (s.polys.get(name) || []).map((P) => `<path d="M${P.map((q) => `${r1(q[0] - b.x)} ${r1(q[1] - b.y)}`).join('L')}Z"/>`).join('');
  const dots = (s.circles.get('nodes') || []).map(([q, r]) => `<circle cx="${r1(q[0] - b.x)}" cy="${r1(q[1] - b.y)}" r="${r}"/>`).join('');
  const labels = s.texts.map(([, q, t, dy]) => `<g transform="translate(${r1(q[0] - b.x)} ${r1(q[1] - b.y)})"><circle r="8"/><text y="${dy}">${t}</text></g>`).join('');
  return `<%# Generated by scripts/generate-art.js — edit the script, not this file. %>
<svg class="model__svg" viewBox="0 0 ${r1(b.w)} ${r1(b.h)}" fill="none" aria-hidden="true">
${layer('ground')}  <g class="m-label">${labels}</g>
  <g class="m-deck">${polys('deck')}</g>
  <g class="m-plate">${polys('plate')}</g>
${layer('joist')}${layer('col')}${layer('beam')}${layer('brace')}${layer('purlin')}${layer('truss')}${layer('stair')}${layer('rail')}  <g class="m-nodes">${dots}</g>
</svg>
`;
}

// ---- Background drawings -------------------------------------------------------
const BLUE = '#2f62d8', RED = '#e31b23';
const svgDoc = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="Arial, Helvetica, sans-serif">\n${body}\n</svg>\n`;
const pathOf = (segs) => segs.map(([a, b, c, d]) => `M${r1(a)} ${r1(b)}L${r1(c)} ${r1(d)}`).join('');
const g = (attrs, inner) => `<g ${attrs}>${inner}</g>`;
const P = (d, attrs = '') => `<path d="${d}" ${attrs}/>`;
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const T = (x, y, t, attrs = '') => `<text x="${r1(x)}" y="${r1(y)}" ${attrs}>${xml(t)}</text>`;

/** A dimension line with ticks and a centred label. */
function dim(x1, y1, x2, y2, label, off = 0) {
  const horiz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
  const segs = [[x1, y1, x2, y2]];
  const t = 7;
  if (horiz) { segs.push([x1 - t, y1 + t, x1 + t, y1 - t], [x2 - t, y2 + t, x2 + t, y2 - t], [x1, y1 - 14, x1, y1 + 14], [x2, y2 - 14, x2, y2 + 14]); }
  else { segs.push([x1 - t, y1 + t, x1 + t, y1 - t], [x2 - t, y2 + t, x2 + t, y2 - t], [x1 - 14, y1, x1 + 14, y1], [x2 - 14, y2, x2 + 14, y2]); }
  const lx = (x1 + x2) / 2 + (horiz ? 0 : -12 + off), ly = (y1 + y2) / 2 + (horiz ? -10 + off : 4);
  return P(pathOf(segs)) + T(lx, ly, label, `text-anchor="${horiz ? 'middle' : 'end'}" stroke="none" fill="${BLUE}" font-size="15"`);
}
const bubble = (x, y, t, r = 18) => `<circle cx="${x}" cy="${y}" r="${r}"/>` + T(x, y + 6, t, `text-anchor="middle" stroke="none" fill="${BLUE}" font-size="17" font-weight="700"`);

function bgFrame() {
  const s = new Sketch(iso(26));
  const X = [0, 6, 12, 18, 24, 30, 36], Y = [0, 7, 14, 21], Z = [0, 4, 8, 12, 16, 20];
  for (const x of X) s.line('a', [x, -2, 0], [x, 23, 0]);
  for (const y of Y) s.line('a', [-2, y, 0], [38, y, 0]);
  for (const x of X) for (const y of Y) s.line('c', [x, y, 0], [x, y, 20]);
  for (const z of Z.slice(1)) { for (const y of Y) s.line('b', [0, y, z], [36, y, z]); for (const x of X) s.line('b', [x, 0, z], [x, 21, z]); }
  for (const z of Z.slice(1, -1)) for (let x = 2; x < 36; x += 2) if (x % 6) s.line('j', [x, 0, z], [x, 21, z]);
  for (const [x0, x1, z0, z1] of [[12, 18, 0, 4], [12, 18, 4, 8], [24, 30, 8, 12], [24, 30, 12, 16], [0, 6, 16, 20]]) { s.line('r', [x0, 0, z0], [x1, 0, z1]); s.line('r', [x1, 0, z0], [x0, 0, z1]); }
  for (const [y0, y1, z0, z1] of [[0, 7, 0, 4], [7, 14, 8, 12], [14, 21, 4, 8]]) { s.line('r', [36, y0, z0], [36, (y0 + y1) / 2, z1]); s.line('r', [36, y1, z0], [36, (y0 + y1) / 2, z1]); }
  const b = s.bounds(40);
  const L = (k) => s.d(s.layers.get(k), b);
  return svgDoc(r1(b.w), r1(b.h), [
    g(`stroke="${BLUE}" stroke-opacity=".18" stroke-width="1"`, P(L('a'))),
    g(`stroke="${BLUE}" stroke-opacity=".28" stroke-width="1"`, P(L('j'))),
    g(`stroke="${BLUE}" stroke-opacity=".55" stroke-width="1.6"`, P(L('b'))),
    g(`stroke="${BLUE}" stroke-opacity=".75" stroke-width="2.4"`, P(L('c'))),
    g(`stroke="${RED}" stroke-opacity=".55" stroke-width="1.6"`, P(L('r'))),
  ].join('\n'));
}

function bgTruss() {
  const W = 1600, H = 900, x0 = 140, x1 = 1460, yb = 520, rise = 220, n = 12;
  const yt = (x) => yb - rise * (1 - Math.abs(x - (x0 + x1) / 2) / ((x1 - x0) / 2));
  const segs = [[x0, yb, x1, yb], [x0, yb, (x0 + x1) / 2, yb - rise], [(x0 + x1) / 2, yb - rise, x1, yb]];
  const web = [];
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) / n) * i;
    web.push([x, yb, x, yt(x)]);
    const xn = i < n / 2 ? x + (x1 - x0) / n : x - (x1 - x0) / n;
    if (i !== n / 2) web.push([x, yb, xn, yt(xn)]);
  }
  const cols = [[x0, yb, x0, 820], [x1, yb, x1, 820], [x0 - 16, 820, x0 + 16, 820], [x1 - 16, 820, x1 + 16, 820]];
  const gusset = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) / n) * i; gusset.push(`<circle cx="${r1(x)}" cy="${yb}" r="5"/>`); }
  return svgDoc(W, H, [
    g(`stroke="${BLUE}" stroke-opacity=".18"`, P(pathOf([[60, 820, 1540, 820], [x0, 80, x0, 860], [x1, 80, x1, 860], [(x0 + x1) / 2, 80, (x0 + x1) / 2, 860]]), 'stroke-dasharray="14 8"')),
    g(`stroke="${BLUE}" stroke-opacity=".8" stroke-width="3"`, P(pathOf([...segs, ...cols]))),
    g(`stroke="${BLUE}" stroke-opacity=".5" stroke-width="1.8"`, P(pathOf(web))),
    g(`stroke="${BLUE}" stroke-opacity=".7" stroke-width="1.6" fill="none"`, gusset.join('')),
    g(`stroke="${RED}" stroke-opacity=".6" stroke-width="1.4"`, dim(x0, 880, x1, 880, 'SPAN 36\'-0"') + dim(1520, yb, 1520, yb - rise, 'RISE 6\'-0"', 60)),
    g(`stroke="${BLUE}" stroke-opacity=".6" stroke-width="1.6"`, bubble(x0, 60, 'A') + bubble((x0 + x1) / 2, 60, 'B') + bubble(x1, 60, 'C')),
    T(x0 + 20, yb + 40, 'T1 · PRATT TRUSS · TYP.', `stroke="none" fill="${BLUE}" fill-opacity=".7" font-size="18" letter-spacing="3"`),
  ].join('\n'));
}

function bgStair() {
  const W = 1600, H = 900, n = 14, run = 52, riser = 34, x0 = 260, y0 = 820;
  const steps = [];
  for (let i = 0; i < n; i++) { const x = x0 + i * run, y = y0 - i * riser; steps.push([x, y, x, y - riser], [x, y - riser, x + run, y - riser]); }
  const xe = x0 + n * run, ye = y0 - n * riser;
  const stringer = [[x0 - 30, y0 + 30, xe, ye + 30], [x0 - 30, y0 + 30, x0 - 30, y0 + 70], [xe, ye + 30, xe + 320, ye + 30], [xe, ye, xe + 320, ye], [xe + 320, ye, xe + 320, 840]];
  const rail = [[x0, y0 - 110, xe, ye - 110], [xe, ye - 110, xe + 320, ye - 110], [xe, ye - 60, xe + 320, ye - 60]];
  const posts = [];
  for (let i = 0; i <= n; i += 2) { const x = x0 + i * run, y = y0 - i * riser; posts.push([x, y - riser * (i < n ? 1 : 0), x, y - 110 - (i ? 0 : 0)]); }
  for (let x = xe; x <= xe + 320; x += 80) posts.push([x, ye, x, ye - 110]);
  return svgDoc(W, H, [
    g(`stroke="${BLUE}" stroke-opacity=".18"`, P(pathOf([[80, 840, 1540, 840], [80, ye, 1540, ye]]), 'stroke-dasharray="14 8"')),
    g(`stroke="${BLUE}" stroke-opacity=".75" stroke-width="2.2"`, P(pathOf(steps))),
    g(`stroke="${BLUE}" stroke-opacity=".85" stroke-width="3"`, P(pathOf(stringer))),
    g(`stroke="${BLUE}" stroke-opacity=".5" stroke-width="1.8"`, P(pathOf([...rail, ...posts]))),
    g(`stroke="${RED}" stroke-opacity=".6" stroke-width="1.4"`, dim(x0, 880, xe, 880, `${n} RISERS @ 7"`) + dim(1500, 840, 1500, ye, 'T.O. LANDING', 60)),
    T(xe + 20, ye - 140, 'ST-1 · STAIR ELEVATION', `stroke="none" fill="${BLUE}" fill-opacity=".7" font-size="18" letter-spacing="3"`),
  ].join('\n'));
}

function bgConnection() {
  const W = 1600, H = 900;
  // Column (vertical W-shape), beam (horizontal) and a brace at 45°, with a gusset plate
  const col = [[700, 40, 700, 860], [760, 40, 760, 860], [690, 40, 690, 860], [770, 40, 770, 860]];
  const beam = [[770, 330, 1540, 330], [770, 350, 1540, 350], [770, 470, 1540, 470], [770, 490, 1540, 490]];
  const brace = [[880, 620, 1300, 860], [920, 560, 1360, 812]];
  const plate = [[770, 490, 1010, 490], [1010, 490, 1010, 560], [1010, 560, 900, 720], [900, 720, 770, 720], [770, 720, 770, 490]];
  const bolts = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) bolts.push(`<circle cx="${800 + c * 60}" cy="${370 + r * 30}" r="8"/>`);
  for (let i = 0; i < 4; i++) for (let c = 0; c < 2; c++) bolts.push(`<circle cx="${r1(925 + i * 34 + c * 22)}" cy="${r1(600 + i * 20 - c * 38)}" r="8"/>`);
  const left = [[80, 600, 690, 600], [80, 640, 690, 640], [80, 220, 690, 220], [80, 240, 690, 240]];
  return svgDoc(W, H, [
    g(`stroke="${BLUE}" stroke-opacity=".18"`, P(pathOf([[730, 0, 730, 900], [0, 410, 1600, 410]]), 'stroke-dasharray="18 8 4 8"')),
    g(`stroke="${BLUE}" stroke-opacity=".8" stroke-width="2.6"`, P(pathOf([...col, ...beam]))),
    g(`stroke="${BLUE}" stroke-opacity=".6" stroke-width="2"`, P(pathOf([...brace, ...left]))),
    g(`stroke="${RED}" stroke-opacity=".75" stroke-width="2.2"`, P(pathOf(plate))),
    g(`stroke="${BLUE}" stroke-opacity=".8" stroke-width="1.8"`, bolts.join('')),
    g(`stroke="${RED}" stroke-opacity=".6" stroke-width="1.4"`, dim(800, 270, 860, 270, '3"') + dim(1080, 370, 1080, 460, '3 @ 3"', 60) + dim(770, 780, 1010, 780, 'PL 3/8"')),
    T(1110, 570, 'GUSSET CONNECTION · DETAIL 4', `stroke="none" fill="${BLUE}" fill-opacity=".7" font-size="18" letter-spacing="3"`),
    T(1110, 600, '(8) 3/4" A325-N BOLTS', `stroke="none" fill="${BLUE}" fill-opacity=".55" font-size="15" letter-spacing="2"`),
  ].join('\n'));
}

function bgPlan() {
  const W = 1600, H = 900, xs = [180, 400, 620, 840, 1060, 1280, 1460], ys = [170, 400, 630, 820];
  const grid = [...xs.map((x) => [x, 110, x, 870]), ...ys.map((y) => [120, y, 1520, y])];
  const beams = [];
  for (const y of ys) beams.push([xs[0], y, xs[xs.length - 1], y]);
  for (const x of xs) beams.push([x, ys[0], x, ys[ys.length - 1]]);
  const joists = [];
  for (let i = 0; i < xs.length - 1; i++) for (let k = 1; k < 4; k++) { const x = xs[i] + ((xs[i + 1] - xs[i]) / 4) * k; joists.push([x, ys[0], x, ys[ys.length - 1]]); }
  const cols = xs.flatMap((x) => ys.map((y) => `<rect x="${x - 9}" y="${y - 9}" width="18" height="18"/>`)).join('');
  const marks = [];
  xs.slice(0, -1).forEach((x, i) => ys.forEach((y, j) => { if ((i + j) % 2 === 0) marks.push(T((x + xs[i + 1]) / 2, y - 10, `B${j + 1}${String(i + 1).padStart(2, '0')}`, `text-anchor="middle" stroke="none" fill="${BLUE}" font-size="14" fill-opacity=".75"`)); }));
  return svgDoc(W, H, [
    g(`stroke="${BLUE}" stroke-opacity=".2"`, P(pathOf(grid), 'stroke-dasharray="18 8 4 8"')),
    g(`stroke="${BLUE}" stroke-opacity=".3" stroke-width="1"`, P(pathOf(joists))),
    g(`stroke="${BLUE}" stroke-opacity=".75" stroke-width="2.4"`, P(pathOf(beams))),
    g(`stroke="${BLUE}" stroke-opacity=".9" stroke-width="2" fill="${BLUE}" fill-opacity=".12"`, cols),
    g(`stroke="${RED}" stroke-opacity=".55" stroke-width="1.8"`, P(pathOf([[xs[2], ys[0], xs[3], ys[1]], [xs[3], ys[0], xs[2], ys[1]], [xs[5], ys[2], xs[6], ys[3]], [xs[6], ys[2], xs[5], ys[3]]]))),
    g(`stroke="${BLUE}" stroke-opacity=".6" stroke-width="1.6"`, xs.map((x, i) => bubble(x, 80, String(i + 1))).join('') + ys.map((y, i) => bubble(80, y, 'ABCD'[i])).join('')),
    marks.join(''),
    T(1060, 880, 'E-101 · ERECTION PLAN', `stroke="none" fill="${BLUE}" fill-opacity=".7" font-size="18" letter-spacing="3"`),
  ].join('\n'));
}

function bgDeck() {
  const W = 1600, H = 900, y = 300, pitch = 120, depth = 44;
  // Composite deck profile
  let d = `M60 ${y}`;
  for (let x = 60; x < 1440; x += pitch) d += `L${x + 30} ${y}L${x + 45} ${y + depth}L${x + 75} ${y + depth}L${x + 90} ${y}L${x + pitch} ${y}`;
  const slab = [[60, y - 90, 1500, y - 90], [60, y - 90, 60, y], [1500, y - 90, 1500, y]];
  // Open-web bar joist under the deck
  const jt = y + depth, jb = jt + 260, x0 = 120, x1 = 1440, n = 16;
  const chords = [[x0, jt, x1, jt], [x0, jt + 10, x1, jt + 10], [x0 + 60, jb, x1 - 60, jb], [x0 + 60, jb - 10, x1 - 60, jb - 10]];
  const web = [];
  for (let i = 0; i < n; i++) { const xa = x0 + 60 + ((x1 - x0 - 120) / n) * i, xb = x0 + 60 + ((x1 - x0 - 120) / n) * (i + 1); web.push(i % 2 ? [xa, jt + 10, xb, jb - 10] : [xa, jb - 10, xb, jt + 10]); }
  const seats = [[x0, jt + 10, x0 + 60, jb - 10], [x1, jt + 10, x1 - 60, jb - 10], [x0 - 40, jt + 40, x0 + 80, jt + 40], [x1 + 40, jt + 40, x1 - 80, jt + 40]];
  const studs = [];
  for (let x = 60 + 60; x < 1440; x += pitch * 2) studs.push([x, y + depth, x, y - 40], [x - 10, y - 40, x + 10, y - 40]);
  return svgDoc(W, H, [
    g(`stroke="${BLUE}" stroke-opacity=".18"`, P(pathOf([[60, jb + 120, 1540, jb + 120]]), 'stroke-dasharray="14 8"')),
    g(`stroke="${BLUE}" stroke-opacity=".8" stroke-width="2.4"`, P(d) + P(pathOf(slab))),
    g(`stroke="${BLUE}" stroke-opacity=".75" stroke-width="2.6"`, P(pathOf([...chords, ...seats]))),
    g(`stroke="${BLUE}" stroke-opacity=".5" stroke-width="1.8"`, P(pathOf(web))),
    g(`stroke="${RED}" stroke-opacity=".6" stroke-width="1.8"`, P(pathOf(studs))),
    g(`stroke="${RED}" stroke-opacity=".6" stroke-width="1.4"`, dim(x0, jb + 70, x1, jb + 70, '24K7 @ 5\'-0" O.C.') + dim(1560, y - 90, 1560, y + depth, '6 1/2"')),
    T(80, y - 120, 'J&D-2 · JOIST & DECK SECTION', `stroke="none" fill="${BLUE}" fill-opacity=".7" font-size="18" letter-spacing="3"`),
  ].join('\n'));
}

// ---- Software badges -------------------------------------------------------------
// Neutral typographic badges. Replace these two files with the vendors' official logo
// artwork (keep the file names) if you have permission to use it.
const badge = (w, label, accent) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 56" font-family="Arial, Helvetica, sans-serif">
<rect x=".5" y=".5" width="${w - 1}" height="55" rx="12" fill="#0a1430" stroke="#ffffff" stroke-opacity=".14"/>
<rect x="14" y="16" width="5" height="24" rx="2.5" fill="${accent}"/>
<text x="30" y="37" font-size="23" font-weight="700" fill="#ffffff" letter-spacing=".5">${label}</text>
</svg>
`;

// ---- Write everything ------------------------------------------------------------
function write(rel, content) {
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`${rel}  ${(content.length / 1024).toFixed(1)} KB`);
}

write('views/site/partials/hero-model.ejs', heroBuilding());
write('public/img/bg/frame.svg', bgFrame());
write('public/img/bg/truss.svg', bgTruss());
write('public/img/bg/stair.svg', bgStair());
write('public/img/bg/connection.svg', bgConnection());
write('public/img/bg/plan.svg', bgPlan());
write('public/img/bg/deck.svg', bgDeck());
write('public/img/software/sds2.svg', badge(112, 'SDS/2', '#e31b23'));
write('public/img/software/tekla.svg', badge(118, 'TEKLA', '#3b74f0'));

/**
 * Twelve-second launch film: a pin drop becomes a finished map video in every size.
 * Every picture is a pure function of time, so any frame can be rendered alone and matches the full export.
 * Preview: npx vite, then /video/?play  (add &layout=tall)
 */
import { Scene3D } from "../src/lib/engine/scene3d";
import { MAP_THEMES } from "../src/lib/engine/themes";
import type { MapThemeId } from "../src/lib/engine/themes";
import { drawMarker, drawSky, drawVehicle, haloText } from "../src/lib/engine/draw";
import { CANON } from "../src/lib/engine/grid";
import { findCountry } from "../src/lib/data/world";
import { distanceKm, greatCircle } from "../src/lib/utils/geo";
import T from "./timeline.json";

const q = new URLSearchParams(location.search);
const tall = q.get("layout") === "tall";
const W = tall ? 1080 : 1920, H = tall ? 1350 : 1080;
const canvas = document.querySelector<HTMLCanvasElement>("#film")!;
canvas.width = W; canvas.height = H;
const g = canvas.getContext("2d")!;
type Ctx = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };

/* ── time and curves ── */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const at = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const smooth = (u: number) => u * u * (3 - 2 * u);
const out = (u: number) => 1 - (1 - u) ** 4;
const back = (u: number) => 1 + 2.32 * (u - 1) ** 3 + 1.32 * (u - 1) ** 2;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const rand = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const PIXEL = '"Pixelify Sans"', SANS = "Geist, system-ui, sans-serif", INK = "#0b1730";

/* ── the map ── */
const DELHI = { lat: 28.6139, lng: 77.209 }, PARIS = { lat: 48.8566, lng: 2.3522 };
const ROUTE = greatCircle(DELHI, PARIS, 160), KM = distanceKm(DELHI, PARIS);
const INDIA = findCountry("India", "low")!.id, FRANCE = findCountry("France", "low")!.id;
const LOOKS: MapThemeId[] = ["cartoon", "neon", "treasure", "papercut"];
const BASE = (tall ? 1650 : 1920) / 5.41 / CANON;

const scenes = new Map<string, Scene3D>();
function scene(id: MapThemeId): Scene3D {
  let s = scenes.get(id);
  if (!s) scenes.set(id, (s = new Scene3D({ shape: "flat", variant: id === "blocks" ? "blocks" : "solid", theme: MAP_THEMES[id], width: W, height: H, baseScale: BASE, blockSize: 2.6, relief: 1.15, sea: true, detail: "high" })));
  return s;
}

const flightAt = (t: number) => smooth(at(t, T.takeoff, T.arrive));
function camera(t: number) {
  const push = at(t, 0, T.takeoff), f = flightAt(t), after = at(t, T.arrive, T.click + 1.5), away = Math.sin(Math.PI * f);
  // Delhi sits right of the headline in landscape, below it in portrait
  const start = tall ? { lng: 77, lat: 33.5 } : { lng: 67.5, lat: 27.5 }, end = tall ? { lng: 5, lat: 47 } : { lng: 7, lat: 46 };
  const mid = { lng: lerp(start.lng, end.lng, f), lat: lerp(start.lat, end.lat, f) + 5 * away };
  return {
    ...mid,
    k: lerp(lerp(9.6, 8.2, out(push)), 6.4, f) - 3.6 * away - 1.6 * smooth(at(t, T.arrive + 0.2, T.home + 0.6)),
    tilt: lerp(lerp(66, 57, smooth(push)), 50, f) - 8 * away,
    bearing: lerp(lerp(-20, -10, smooth(push)), -6, f) + 14 * after,
  };
}

/** One theme's map with its route and pins, drawn into its own layer. */
const layers = new Map<string, HTMLCanvasElement>();
function mapLayer(id: MapThemeId, t: number): HTMLCanvasElement {
  let c = layers.get(id);
  if (!c) { c = document.createElement("canvas"); c.width = W; c.height = H; layers.set(id, c); }
  const x = c.getContext("2d")!, s = scene(id), pal = MAP_THEMES[id];
  s.setCamera(camera(t));
  const hit = at(t, T.pin, T.pin + 0.35), land = at(t, T.arrive, T.arrive + 0.35);
  s.setCountries(new Map([
    [INDIA, { color: pal.accent, amount: hit ? 1 : 0, rise: hit ? 0.7 * back(hit) : 0 }],
    [FRANCE, { color: pal.accent, amount: land ? 1 : 0, rise: land ? 0.7 * back(land) : 0 }],
  ]));
  drawSky(x, pal, W, H, false, 1, t);
  s.render(t);
  x.drawImage(s.canvas, 0, 0);

  // route: a dark casing under the bright line keeps it readable on every theme
  const f = flightAt(t), n = ROUTE.length - 1, lift = (i: number) => 13 * Math.sin((Math.PI * i) / n);
  if (f > 0) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= Math.floor(f * n); i++) { const p = s.project(ROUTE[i][0], ROUTE[i][1], lift(i)); pts.push([p.x, p.y]); }
    const i0 = Math.min(n - 1, Math.floor(f * n)), u = f * n - i0;
    const head = s.project(lerp(ROUTE[i0][0], ROUTE[i0 + 1][0], u), lerp(ROUTE[i0][1], ROUTE[i0 + 1][1], u), lerp(lift(i0), lift(i0 + 1), u));
    pts.push([head.x, head.y]);
    x.lineCap = "round"; x.lineJoin = "round";
    for (const [w, col] of [[15, "rgba(8,16,36,.55)"], [8, pal.accent]] as const) {
      x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineWidth = w; x.strokeStyle = col; x.stroke();
    }
    if (f < 1) {
      const next = s.project(ROUTE[i0 + 1][0], ROUTE[i0 + 1][1], lift(i0 + 1)), prev = pts[Math.max(0, pts.length - 3)];
      drawVehicle(x, "plane", head.x, head.y, Math.atan2(next.y - prev[1], next.x - prev[0]), 3.6 * clamp(Math.min(f, 1 - f) * 14, 0.4, 1), pal.accent, t);
    }
  }
  // Delhi's pin falls in; Paris gets a star on arrival
  const d = s.project(DELHI.lng, DELHI.lat, 3), fall = at(t, 0.08, T.pin);
  const squash = t > T.pin ? 1 + 0.16 * Math.exp(-(t - T.pin) * 13) * Math.cos((t - T.pin) * 34) : 1;
  const size = 3.3 * lerp(1, 0.62, smooth(at(t, T.takeoff - 0.2, T.takeoff + 0.6)));
  x.save(); x.translate(d.x, d.y - H * 0.85 * (1 - fall * fall)); x.scale(2 - squash, squash); drawMarker(x, "pin", 0, 0, size, pal.accent, INK); x.restore();
  if (t > T.pin && t < T.pin + 1.1) dust(x, d.x, d.y, t - T.pin, 26, 1);
  if (t > T.arrive && t < T.arrive + 1) { const p = s.project(PARIS.lng, PARIS.lat, 2); dust(x, p.x, p.y, t - T.arrive, 18, 2); }
  if (t > T.arrive) { const p = s.project(PARIS.lng, PARIS.lat, 5); drawMarker(x, "star", p.x, p.y - 14, 2.9 * back(at(t, T.arrive, T.arrive + 0.3)), pal.accent, INK); }
  return c;
}

/** Square chips thrown up by an impact. */
function dust(x: Ctx, px: number, py: number, t: number, count: number, seed: number) {
  const cols = ["#7cbd4b", "#5da144", "#9a6b43", "#ffd23e", "#ffffff"];
  for (let i = 0; i < count; i++) {
    const a = Math.PI * (1.08 + 0.84 * rand(i, seed)), v = 420 + 620 * rand(seed, i), s = (12 + 16 * rand(i, seed + 5)) * clamp(1.25 - t * 1.3);
    x.fillStyle = cols[i % cols.length];
    x.fillRect(px + Math.cos(a) * v * t - s / 2, py + Math.sin(a) * v * t + 1100 * t * t - s / 2, s, s);
  }
}

/* ── type ── */
function font(x: Ctx, size: number, family = PIXEL, weight = 600) {
  x.font = `${weight} ${size}px ${family}`; x.textBaseline = "alphabetic"; x.fontVariantCaps = "normal";
}
/** A line that rises out of its own baseline mask, and drops back through it on the way out. */
function maskedLine(text: string, x: number, base: number, size: number, inn: number, outt: number, t: number, fill: string, halo: string | null, align: CanvasTextAlign = "left") {
  const a = out(at(t, inn, inn + 0.42)), b = at(t, outt, outt + 0.22) ** 2;
  if (a <= 0 || b >= 1) return;
  g.save();
  g.beginPath(); g.rect(0, base - size * 0.95, W, size * 1.25); g.clip();
  font(g, size); g.textAlign = align;
  const y = base + size * 1.3 * (1 - a) + size * 1.3 * b;
  if (halo) haloText(g, text, x, y, fill, halo, size * 0.2); else { g.fillStyle = fill; g.fillText(text, x, y); }
  g.restore();
}

/* ── the block landscape around the product ── */
const CELL = tall ? 20 : 22, GROUND = Math.round(H * (tall ? 0.83 : 0.82));
const surface = (c: number) => Math.round(1.1 * Math.sin(c * 0.16 + 0.6) + 0.8 * Math.sin(c * 0.37));
const groundLayer = (() => {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const px = (col: string, a: number, b: number) => { x.fillStyle = col; x.fillRect(a * CELL, GROUND + b * CELL, CELL, CELL); };
  for (let a = 0; a <= W / CELL; a++) {
    const top = surface(a);
    for (let b = top; GROUND + b * CELL < H; b++) {
      const r = rand(a, b + 40), depth = b - top;
      px(depth === 0 ? (r > 0.5 ? "#7cbd4b" : "#5da144") : depth === 1 && r > 0.6 ? "#5da144" : depth > 3 ? (r > 0.25 ? "#6b4a2e" : "#855a37") : r > 0.45 ? "#9a6b43" : "#855a37", a, b);
    }
  }
  for (const a of tall ? [3, 50] : [3, 9, 80, 85]) {
    const b = surface(a);
    px("#6b4a2e", a, b - 1);
    for (const d of [-1, 0, 1]) { px(d === 1 ? "#3f744a" : "#4f8a5b", a + d, b - 2); px(d === -1 ? "#4f8a5b" : "#3f744a", a + d, b - 3); }
    px("#4f8a5b", a, b - 4);
  }
  return c;
})();
function skyWorld(t: number) {
  const s = g.createLinearGradient(0, 0, 0, H * 0.85); s.addColorStop(0, "#b9dcff"); s.addColorStop(1, "#f7fbff");
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  for (const [cx, cy, z] of tall ? [[0.04, 0.03, 1], [0.78, 0.4, 0.8]] : [[0.01, 0.13, 0.95], [0.87, 0.07, 1], [0.8, 0.36, 0.6]]) {
    const u = 22 * z, x = cx * W + (t - 7) * 9 * z, y = cy * H;
    g.fillStyle = "#fff"; g.fillRect(x + 4 * u, y, 4 * u, u); g.fillRect(x + 2 * u, y + u, 8 * u, u); g.fillRect(x, y + 2 * u, 12 * u, u);
    g.fillStyle = "#deecfa"; g.fillRect(x, y + 3 * u, 12 * u, u);
  }
}

/* ── product objects ── */
/** Map picture in a block frame, cropped around Paris to the frame's own shape. */
function frame(map: HTMLCanvasElement, b: Box, edge: number, focus: { x: number; y: number }) {
  if (edge > 0) {
    g.fillStyle = "rgba(16,34,66,.16)"; g.fillRect(b.x - edge, b.y + b.h + edge * 2, b.w + edge * 2, edge * 1.4);
    g.fillStyle = "#ffffff"; g.fillRect(b.x - edge, b.y - edge, b.w + edge * 2, b.h + edge * 2);
    g.fillStyle = "#c3cfdd"; g.fillRect(b.x - edge, b.y + b.h + edge, b.w + edge * 2, edge);
  }
  const s = Math.max(b.w / W, b.h / H), sw = b.w / s, sh = b.h / s;
  g.imageSmoothingQuality = "high";
  g.drawImage(map, clamp(focus.x - sw / 2, 0, W - sw), clamp(focus.y - sh / 2, 0, H - sh), sw, sh, b.x, b.y, b.w, b.h);
}
function tag(text: string, sub: string, b: Box, a: number) {
  if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  font(g, 26, SANS, 700); const w1 = g.measureText(text).width; font(g, 26, SANS, 500); const w2 = g.measureText(sub).width;
  const w = w1 + w2 + 46, h = 48;
  g.fillStyle = INK; g.fillRect(b.x + 14, b.y + 14, w, h);
  g.textAlign = "left"; g.fillStyle = "#ffd23e"; font(g, 26, SANS, 700); g.fillText(text, b.x + 30, b.y + 47);
  g.fillStyle = "#fff"; font(g, 26, SANS, 500); g.fillText(sub, b.x + 30 + w1 + 12, b.y + 47);
  g.restore();
}
function button(t: number, b: Box) {
  const inn = back(at(t, T.button, T.button + 0.3)), gone = at(t, T.click + 0.14, T.click + 0.4) ** 2;
  const press = t < T.click ? smooth(at(t, T.click - 4 / 60, T.click)) : 1 - out(at(t, T.click, T.click + 9 / 60));
  if (inn <= 0 || gone >= 1) return;
  const y = b.y + (1 - inn) * 90 + gone * H * 0.4 + press * 9;
  g.save(); g.globalAlpha = clamp(at(t, T.button, T.button + 0.12));
  g.fillStyle = "#1f5323"; g.fillRect(b.x, y + b.h - 4, b.w, 14 - press * 9);
  g.fillStyle = "#2f7a33"; g.fillRect(b.x, y, b.w, b.h);
  g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(b.x, y, b.w, 6);
  g.fillStyle = "#fff"; g.textAlign = "center"; font(g, 38, SANS, 600); g.fillText("Export all four sizes", b.x + b.w / 2, y + b.h / 2 + 14);
  g.restore();
}
function cursor(x: number, y: number, press: number) {
  g.save(); g.translate(x, y); g.scale(3.1 - press * 0.35, 3.1 - press * 0.35);
  g.beginPath(); [0, 0, 0, 17, 4, 13.2, 6.8, 19.4, 9.8, 18, 7, 12, 12.4, 12].forEach((v, i, a) => { if (i % 2 === 0) (i ? g.lineTo : g.moveTo).call(g, v, a[i + 1]); });
  g.closePath(); g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 8; g.shadowOffsetY = 4; g.fillStyle = "#0a0a0a"; g.fill(); g.shadowColor = "transparent";
  g.lineWidth = 1.5; g.strokeStyle = "#fff"; g.lineJoin = "round"; g.stroke(); g.restore();
}

/** The brand mark, same geometry as the site header. */
function mark(cx: number, cy: number, r: number, color: string) {
  g.save(); g.translate(cx, cy); g.scale(r / 8.25, r / 8.25); g.strokeStyle = color; g.lineWidth = 1.25;
  g.beginPath(); g.arc(0, 0, 8.25, 0, 7); g.stroke();
  g.beginPath(); g.ellipse(0, 0, 3.5, 8.25, 0, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(-8.25, 0); g.lineTo(8.25, 0); g.stroke(); g.restore();
}

const GLOBE = 1000;
let globe: Scene3D | null = null;
function globeLayer(t: number) {
  if (!globe) {
    const F = GLOBE / 2 / Math.tan((35 * Math.PI) / 360), r = 0.43 * GLOBE;
    globe = new Scene3D({ shape: "globe", variant: "blocks", theme: MAP_THEMES.blocks, width: GLOBE, height: GLOBE, baseScale: F / (Math.sqrt((F / r) ** 2 + 1) - 1) / CANON, blockSize: 3, relief: 1, sea: true, detail: "low" });
  }
  globe.setCamera({ lng: 66 + (t - T.logo) * 9, lat: -4, k: 1, tilt: 0, bearing: 0 });
  globe.setCountries(new Map([[INDIA, { color: "#ffd23e", amount: 1, rise: 0.6 }]]));
  globe.render(t);
  return globe.canvas;
}

/* ── layout anchors ── */
const CARD: Box = tall ? { x: 70, y: 190, w: 940, h: 1175 * 0.6 } : { x: 510, y: 90, w: 900, h: 506 };
const BUTTON: Box = tall ? { x: 300, y: 935, w: 480, h: 92 } : { x: 720, y: 668, w: 480, h: 92 };
const base = GROUND - (tall ? 26 : 30);
const SLOTS: Box[] = tall
  ? [{ x: 60, y: base - 338, w: 600, h: 338 }, { x: 700, y: base - 569, w: 320, h: 569 }, { x: 60, y: base - 338 - 44 - 296, w: 296, h: 296 }, { x: 396, y: base - 338 - 44 - 330, w: 264, h: 330 }]
  : [{ x: 110, y: base - 330, w: 587, h: 330 }, { x: 757, y: base - 520, w: 292, h: 520 }, { x: 1109, y: base - 350, w: 350, h: 350 }, { x: 1519, y: base - 390, w: 312, h: 390 }];
const NAMES = [["16:9", "YouTube"], ["9:16", "Reels"], ["1:1", "Feed"], ["4:5", "Post"]];
const box = (a: Box, b: Box, u: number): Box => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), w: lerp(a.w, b.w, u), h: lerp(a.h, b.h, u) });
const FULL: Box = { x: 0, y: 0, w: W, h: H };

/** Which look is on screen, and the one wiping in over it. */
function looks(t: number): [MapThemeId, MapThemeId | null, number] {
  const steps: [number, MapThemeId][] = [[0, "blocks"], ...T.wipes.map((w, i) => [w, LOOKS[i]] as [number, MapThemeId]), [T.home, "blocks"]];
  let i = steps.length - 1;
  while (t < steps[i][0]) i--;
  const u = at(t, steps[i][0], steps[i][0] + 0.3);
  return i > 0 && u < 1 ? [steps[i - 1][1], steps[i][1], u] : [steps[i][1], null, 1];
}
function mapNow(t: number): HTMLCanvasElement {
  const [from, to, u] = looks(t);
  const under = mapLayer(from, t);
  if (!to) return under;
  const over = mapLayer(to, t), x = under.getContext("2d")!, C = tall ? 135 : 120, cols = Math.ceil(W / C), rows = Math.ceil(H / C);
  x.save(); x.beginPath();
  for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
    const s = C * out(clamp((u * 1.5 - ((a + b) / (cols + rows)) * 0.95 - 0.1 * rand(a, b)) / 0.4));
    if (s > 0.5) x.rect(a * C + (C - s) / 2, b * C + (C - s) / 2, s + 0.5, s + 0.5);
  }
  x.clip(); x.drawImage(over, 0, 0); x.restore();
  return under;
}

function draw(t: number) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  const L = tall ? 72 : 110, big = tall ? 118 : 132;

  if (t < T.shrink) {
    const kick = t > T.pin ? 14 * Math.exp(-(t - T.pin) * 14) * Math.cos((t - T.pin) * 50) : 0;
    g.drawImage(mapNow(t), -8, -8 + kick, W + 16, H + 16);
    // hook
    const y0 = tall ? 190 : 470;
    maskedLine("Turn any trip", L, y0, big, T.taps[0], T.takeoff - 0.15, t, "#fff", INK);
    maskedLine("into a map video", L, y0 + big * 1.08, big, T.taps[1], T.takeoff - 0.1, t, "#ffd23e", INK);
    // journey read-out
    const o = T.wipes[0] - 0.15, f = flightAt(t);
    if (t > T.takeoff && t < o + 0.3) {
      const y = tall ? 170 : 900;
      maskedLine(f < 1 ? "New Delhi to Paris" : "Bonjour, Paris", L, y, tall ? 92 : 96, T.takeoff + 0.3, o, t, "#fff", INK);
      const a = at(t, T.takeoff + 0.45, T.takeoff + 0.7) * (1 - at(t, o, o + 0.2));
      g.save(); g.globalAlpha = a; font(g, 46, SANS, 700); g.textAlign = "left"; g.fontKerning = "normal";
      haloText(g, `${Math.round(KM * f).toLocaleString("en")} km`, L + 4, y + 70, "#ffd23e", INK, 11); g.restore();
    }
    // looks
    if (t > T.wipes[0]) {
      const y = tall ? 180 : 210;
      maskedLine("14 themes", L, y, big, T.wipes[0], T.home + 0.02, t, "#fff", INK);
      T.wipes.forEach((w, i) => {
        const end = T.wipes[i + 1] ?? T.home, u = at(t, w + 0.1, w + 0.32);
        if (t < w + 0.1 || t > end + 0.1) return;
        const pal = MAP_THEMES[LOOKS[i]];
        g.save(); font(g, (tall ? 84 : 92) * lerp(1.12, 1, out(u)), pal.font ?? SANS, 800); g.textAlign = "left"; g.globalAlpha = clamp(u * 3);
        haloText(g, pal.name, L, H - (tall ? 110 : 100), i === 2 ? "#fff3d6" : pal.accent, i === 2 ? "#4a2a10" : INK, 18); g.restore();
      });
    }
    return;
  }

  skyWorld(t);
  if (t < T.clear + 0.6) {
    const map = mapNow(t), p = scene("blocks").project(PARIS.lng, PARIS.lat, 3), focus = { x: p.x, y: p.y };
    const u = smooth(at(t, T.shrink, T.shrink + 0.55));
    if (t < T.click) {
      frame(map, box(FULL, CARD, u), 12 * u, { x: lerp(W / 2, focus.x, u), y: lerp(H / 2, focus.y, u) });
    } else {
      for (let n = 0; n < 4; n++) {
        const i = 3 - n, land = T.lands[i], v = at(t, T.click + 0.06 + i * 0.05, land), e = smooth(v), b = box(CARD, SLOTS[i], e);
        const drop = at(t, T.clear + i * 0.05, T.clear + 0.4 + i * 0.05) ** 2 * H * 0.9;
        b.y += -(tall ? 60 : 130) * Math.sin(Math.PI * v) + drop - (t > land ? 9 * Math.exp(-(t - land) * 16) * Math.sin((t - land) * 40) : 0);
        frame(map, b, 12, focus);
        tag(NAMES[i][0], NAMES[i][1], b, at(t, land + 0.02, land + 0.16));
      }
    }
  }
  // ending: the block globe comes up behind the hill
  const rise = back(at(t, T.clear + 0.2, T.logo + 0.05));
  if (t > T.clear + 0.2) {
    const s = tall ? 1080 : 1060, cy = lerp(H + s * 0.55, H * (tall ? 0.8 : 0.87), rise);
    g.drawImage(globeLayer(t), W / 2 - s / 2, cy - s / 2, s, s);
  }
  g.drawImage(groundLayer, 0, Math.round((1 - out(at(t, T.shrink, T.shrink + 0.45))) * (H - GROUND + CELL * 7))); // comes up as the map shrinks
  if (t > T.shrink && t < T.clear) T.lands.forEach((l, i) => { if (t > l && t < l + 0.7 && !(tall && i > 1)) dust(g, SLOTS[i].x + SLOTS[i].w / 2, base + 12, t - l, 9, i + 7); });

  button(t, BUTTON);
  const headY = tall ? 225 : 150, hs = tall ? 88 : 100;
  maskedLine("Every size. One click.", W / 2, headY, hs, T.lands[1], T.clear - 0.05, t, INK, null, "center");
  if (t > T.button && t < T.click + 0.5) {
    const m = smooth(at(t, T.button + 0.05, T.click - 0.12)), leave = at(t, T.click + 0.15, T.click + 0.5) ** 2;
    const tx = BUTTON.x + BUTTON.w * 0.8, ty = BUTTON.y + BUTTON.h * 0.62;
    const press = t < T.click ? at(t, T.click - 4 / 60, T.click) : 1 - at(t, T.click, T.click + 0.15);
    cursor(lerp(W + 60, tx, m) + leave * W * 0.4, lerp(H * 0.95, ty, m) - 60 * Math.sin(Math.PI * m) + leave * H * 0.5, press);
  }
  if (t > T.logo - 0.25) {
    const size = tall ? 142 : 168, y = tall ? 330 : 235;
    g.save(); font(g, size); const w = g.measureText("Meridian UI").width, r = size * 0.36, gap = size * 0.3, x0 = (W - w - gap - r * 2) / 2;
    const a = at(t, T.logo - 0.2, T.logo + 0.12);
    g.save(); g.globalAlpha = clamp(a * 2); mark(x0 + r, y - size * 0.31, r * back(a), INK); g.restore();
    g.restore();
    maskedLine("Meridian UI", x0 + r * 2 + gap, y, size, T.logo - 0.12, 99, t, INK, null);
    const lines = tall ? ["Make map videos in your browser.", "Free, no account."] : ["Make map videos in your browser. Free, no account."];
    lines.forEach((l, i) => { const v = out(at(t, T.logo + 0.12 + i * 0.08, T.logo + 0.45 + i * 0.08)); g.save(); g.globalAlpha = v; g.textAlign = "center"; g.fillStyle = "#24344f"; font(g, tall ? 50 : 46, SANS, 600); g.fillText(l, W / 2, y + 92 + i * 64 + 16 * (1 - v)); g.restore(); });
  }
}

const fonts = ['600 40px "Pixelify Sans"', "500 40px Geist", "600 40px Geist", "700 40px Geist", '800 40px "Baloo 2"', "800 40px Orbitron", '400 40px "Pirata One"'];
const ready = Promise.all(fonts.map((f) => document.fonts.load(f))).then((r) => {
  const missing = fonts.filter((_, i) => !r[i].length);
  if (missing.length) throw new Error(`Fonts not loaded: ${missing.join(", ")}`);
});
Object.assign(window, { film: { ready, draw, seconds: T.seconds, fps: T.fps } });
if (q.has("play")) ready.then(() => { const t0 = performance.now(); const loop = () => { draw(((performance.now() - t0) / 1000) % T.seconds); requestAnimationFrame(loop); }; loop(); });
else if (q.has("t")) ready.then(() => draw(Number(q.get("t"))));

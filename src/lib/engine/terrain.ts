/**
 * Stylised climate and relief. Deserts and mountain ranges are placed by hand from a short list, then
 * roughened with noise: right enough to recognise the Sahara or the Himalaya, not survey data.
 */
export type Biome = "ice" | "tundra" | "taiga" | "forest" | "grass" | "savanna" | "desert" | "jungle" | "rock" | "snow";

export const BIOME_COLORS: Record<Biome, string> = {
  ice: "#eef7fc", tundra: "#b9c4a2", taiga: "#4f8a5b", forest: "#5da144", grass: "#7cbd4b",
  savanna: "#c2b04e", desert: "#ecd48b", jungle: "#3c9a3a", rock: "#8f9298", snow: "#ffffff",
};

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth value noise, 0–1. */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// [lng, lat, lng, lat, half-width in degrees, height 0–1]
const RANGES: [number, number, number, number, number, number][] = [
  [73, 36, 82, 30, 3.2, 1], [82, 30, 96, 28.5, 2.6, 1], [80, 34, 98, 34, 5, 0.75], [68, 35, 75, 38, 3, 0.8], [75, 42, 95, 43, 2.4, 0.6], [86, 50, 98, 51, 3, 0.45],
  [-78, 0, -76, -10, 2.4, 0.8], [-76, -10, -68, -20, 3, 0.9], [-69, -20, -70, -36, 2.2, 0.9], [-71, -36, -73, -50, 1.6, 0.6], [-75, 6, -78, 0, 2, 0.65],
  [-150, 63, -140, 61, 3, 0.75], [-135, 59, -120, 51, 3.4, 0.65], [-118, 50, -106, 39, 4, 0.7], [-106, 39, -105, 32, 3, 0.5], [-121, 48, -119, 36, 1.8, 0.6], [-106, 27, -98, 18, 2.6, 0.5], [-84, 35, -74, 43, 1.8, 0.28],
  [6, 45, 14, 47, 1.7, 0.75], [-1, 43, 3, 42.5, 1, 0.5], [20, 49, 26, 46, 1.6, 0.4], [13, 42, 16, 40, 0.9, 0.3], [19, 43, 22, 40, 1.4, 0.4], [40, 43.5, 48, 41.5, 1.6, 0.75], [8, 61, 15, 67, 2, 0.4], [59, 52, 60, 66, 1.8, 0.35],
  [32, 38, 44, 39, 2.4, 0.5], [46, 35, 56, 29, 2.2, 0.6], [43, 15, 45, 18, 1.6, 0.45], [36, 13, 40, 7, 3, 0.6], [30, 0, 37, -4, 2, 0.5], [28, -29, 30, -31, 1.6, 0.45], [-8, 31, 4, 35.5, 1.6, 0.5], [15, 21, 18, 20, 2, 0.35],
  [146, -37, 151, -30, 1.6, 0.25], [168, -45, 172, -42, 1.2, 0.5], [137, -4, 146, -6.5, 1.6, 0.55], [137, 36, 139, 36.5, 1.2, 0.45], [100, 28, 103, 24, 3, 0.5], [130, 62, 145, 66, 4, 0.4], [156, 52, 162, 57, 1.6, 0.4], [-45, 72, -38, 70, 9, 0.45], [73.8, 18, 76.5, 10, 0.9, 0.25],
];
// [lng, lat, radius-lng, radius-lat]
const DESERTS: [number, number, number, number][] = [
  [8, 23, 27, 7.5], [46, 23, 11, 8], [57, 31, 6, 4.5], [71, 27, 4, 3], [103, 42, 13, 4.5], [83, 39, 7, 2.6], [62, 41, 8, 4], [127, -25, 13, 6.5],
  [17, -23, 4, 6], [-69.5, -23, 2, 5], [-112, 33, 6, 5], [-104, 28, 4, 3.5], [-68, -43, 3.5, 6], [44, 9, 5, 4],
];

/** Relief at a point, 0 (lowland) to about 1 (Himalaya). */
export function elevationAt(lng: number, lat: number): number {
  let e = 0;
  for (const [x0, y0, x1, y1, w, h] of RANGES) {
    const dx = x1 - x0, dy = y1 - y0;
    const t = Math.min(1, Math.max(0, ((lng - x0) * dx + (lat - y0) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(lng - x0 - dx * t, lat - y0 - dy * t) / w;
    if (d < 2.2) e = Math.max(e, h * Math.exp(-d * d));
  }
  return Math.min(1, e * (0.72 + 0.5 * noise(lng * 0.9, lat * 0.9)) + 0.09 * noise(lng * 0.35 + 9, lat * 0.35));
}

export function biomeAt(lng: number, lat: number, elevation = elevationAt(lng, lat)): Biome {
  const n = noise(lng * 0.3 + 50, lat * 0.3 + 50);
  const a = Math.abs(lat) + (n - 0.5) * 6;
  if (elevation > 0.62) return "snow";
  if (elevation > 0.4) return "rock";
  if (lat < -62 || (lng > -60 && lng < -18 && lat > 60.5 && lng + lat > 14)) return "ice"; // Antarctica, Greenland
  if (a > 73) return "ice";
  if (a > 66) return "tundra";
  for (const [x, y, rx, ry] of DESERTS) {
    if (((lng - x) / rx) ** 2 + ((lat - y) / ry) ** 2 < 0.8 + n * 0.45) return "desert";
  }
  if (a > 53) return "taiga";
  if (a > 38) return n > 0.45 ? "forest" : "grass";
  if (a > 23) return n > 0.62 ? "forest" : n > 0.3 ? "grass" : "savanna";
  if (a > 11) return n > 0.55 ? "grass" : "savanna";
  return n > 0.28 ? "jungle" : "savanna";
}

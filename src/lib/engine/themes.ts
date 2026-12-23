/** Every look the video map and the 3D maps can wear. One definition drives both 2D and 3D. */
export type MapThemeId =
  | "light" | "dark" | "midnight" | "sand"
  | "blocks" | "cartoon" | "candy" | "neon" | "treasure" | "blueprint" | "chalk" | "atlas" | "terrain" | "papercut";

export type Decoration = "waves" | "grid" | "stars" | "paper" | "clouds" | "compass" | "chalk" | "frame" | "scanlines";

export interface MapTheme {
  id: MapThemeId | "auto";
  name: string;
  /** Sea, and the frame background in flat view. */
  sea: string;
  /** Sky behind 3D views, top to horizon. */
  sky: [string, string];
  land: string;
  /** Several land colours: neighbouring countries never share one. */
  lands?: string[];
  /** Colour land by climate (forest, desert, ice…) instead of by country. */
  biomes?: boolean;
  /** Walls of raised land in 3D. */
  side: string;
  border: string;
  /** Border width in px on a 1080p frame. */
  borderWidth: number;
  /** Outer outline drawn around the coast. */
  coast?: { color: string; width: number };
  dot: string;
  accent: string;
  text: string;
  card: string;
  cardText: string;
  /** Caption corner radius in px at 1080p. */
  radius: number;
  /** Caption outline, for hand-drawn looks. */
  cardBorder?: string;
  /** CSS font-family for titles and captions. Load the font on your page; it falls back to the page font. */
  font?: string;
  deco: Decoration[];
  /** Land style this theme was drawn for. */
  variant?: "solid" | "dots" | "blocks";
  isLight: boolean;
}

export const MAP_THEMES: Record<MapThemeId, MapTheme> = {
  midnight: { id: "midnight", name: "Midnight", sea: "#06101d", sky: ["#020711", "#0c1d33"], land: "#182c47", side: "#0c1a2d", border: "#06101d", borderWidth: 1.4, dot: "#2c4c70", accent: "#38bdf8", text: "#e6f1ff", card: "#e6f1ff", cardText: "#06101d", radius: 18, deco: ["stars"], isLight: false },
  dark: { id: "dark", name: "Dark", sea: "#09090b", sky: ["#050506", "#17171b"], land: "#2a2a30", side: "#17171b", border: "#09090b", borderWidth: 1.4, dot: "#44444e", accent: "#8b8cff", text: "#fafafa", card: "#fafafa", cardText: "#09090b", radius: 18, deco: [], isLight: false },
  light: { id: "light", name: "Light", sea: "#f1f2f5", sky: ["#dfe4ee", "#f8f9fb"], land: "#d5d8e0", side: "#b4b9c6", border: "#f6f6f7", borderWidth: 1.4, dot: "#b9bdc9", accent: "#5b5bf0", text: "#0a0a0b", card: "#0a0a0b", cardText: "#ffffff", radius: 18, deco: [], isLight: true },
  sand: { id: "sand", name: "Sand", sea: "#f2ebdf", sky: ["#f7dcb4", "#f8f1e4"], land: "#dccdb3", side: "#b7a27d", border: "#f2ebdf", borderWidth: 1.4, dot: "#c4b292", accent: "#d9480f", text: "#2a2017", card: "#2a2017", cardText: "#f2ebdf", radius: 18, deco: [], isLight: true },
  blocks: { id: "blocks", name: "Block world", sea: "#3f76e4", sky: ["#6fa8ff", "#c7e1ff"], land: "#6bb04a", biomes: true, side: "#8a6242", border: "#2f5d23", borderWidth: 2, dot: "#6bb04a", accent: "#ffd23e", text: "#ffffff", card: "#2b2b2f", cardText: "#ffffff", cardBorder: "#0d0d10", radius: 0, font: '"Pixelify Sans"', deco: ["clouds"], variant: "blocks", isLight: true },
  cartoon: { id: "cartoon", name: "Cartoon", sea: "#5ccbf2", sky: ["#38b6ee", "#c9f1ff"], land: "#8bd65c", lands: ["#8bd65c", "#ffd45c", "#ff9f6b", "#b9a2ff", "#6fe0b4", "#ff9ec4"], side: "#c98b4d", border: "#22304a", borderWidth: 3, coast: { color: "#22304a", width: 6 }, dot: "#8bd65c", accent: "#ff4d5e", text: "#ffffff", card: "#ffffff", cardText: "#22304a", cardBorder: "#22304a", radius: 30, font: '"Baloo 2"', deco: ["waves", "clouds"], isLight: true },
  candy: { id: "candy", name: "Candy", sea: "#ffe3f1", sky: ["#ffc6e2", "#fff3fa"], land: "#ffffff", lands: ["#ffffff", "#c8f0e4", "#fff0b8", "#d9d4ff", "#ffd0c2"], side: "#f49ac1", border: "#f7a6cb", borderWidth: 2, coast: { color: "#f7a6cb", width: 4 }, dot: "#f49ac1", accent: "#e6317f", text: "#7a1c4b", card: "#ffffff", cardText: "#7a1c4b", cardBorder: "#f7a6cb", radius: 40, font: '"Baloo 2"', deco: [], isLight: true },
  neon: { id: "neon", name: "Neon", sea: "#0d0221", sky: ["#0d0221", "#4a0f5e"], land: "#1c0b3f", side: "#ff2bd6", border: "#00e5ff", borderWidth: 2, coast: { color: "#ff2bd6", width: 4 }, dot: "#00e5ff", accent: "#faff00", text: "#ffffff", card: "#0d0221", cardText: "#00e5ff", cardBorder: "#ff2bd6", radius: 4, font: '"Orbitron"', deco: ["grid", "stars", "scanlines"], isLight: false },
  treasure: { id: "treasure", name: "Treasure map", sea: "#e3cb98", sky: ["#c9a566", "#f0dfb8"], land: "#cda768", side: "#7d5528", border: "#7d5528", borderWidth: 1.6, coast: { color: "#5b3a17", width: 4.5 }, dot: "#8d642f", accent: "#a81e1e", text: "#3f270e", card: "#f3e3bd", cardText: "#3f270e", cardBorder: "#5b3a17", radius: 4, font: '"Pirata One"', deco: ["paper", "compass", "frame"], isLight: true },
  blueprint: { id: "blueprint", name: "Blueprint", sea: "#0f3f8c", sky: ["#0b2f6b", "#1a57b8"], land: "#174fa6", side: "#0b2f6b", border: "#bcd8ff", borderWidth: 1.6, coast: { color: "#ffffff", width: 2.6 }, dot: "#bcd8ff", accent: "#ffe45c", text: "#ffffff", card: "#0b2f6b", cardText: "#ffffff", cardBorder: "#ffffff", radius: 0, deco: ["grid", "frame"], isLight: false },
  chalk: { id: "chalk", name: "Chalkboard", sea: "#24382f", sky: ["#1b2b24", "#345145"], land: "#2f4a3e", side: "#18261f", border: "#cfe3d8", borderWidth: 1.8, coast: { color: "#f4fff9", width: 3.4 }, dot: "#cfe3d8", accent: "#ffd166", text: "#f4fff9", card: "#24382f", cardText: "#f4fff9", cardBorder: "#f4fff9", radius: 10, font: '"Gochi Hand"', deco: ["chalk"], isLight: false },
  atlas: { id: "atlas", name: "School atlas", sea: "#bfe0f2", sky: ["#8fc6e6", "#e8f6fd"], land: "#f6e3a1", lands: ["#f6d88a", "#b9dba0", "#f4b8a0", "#cdbbe6", "#f3c3da", "#a9d6cf"], side: "#a58a5b", border: "#7a6a55", borderWidth: 1.6, dot: "#8aa6b5", accent: "#c81e3a", text: "#1d2f3a", card: "#ffffff", cardText: "#1d2f3a", radius: 8, deco: ["grid"], isLight: true },
  terrain: { id: "terrain", name: "Terrain", sea: "#1f5c86", sky: ["#3f86b8", "#cfe6f2"], land: "#7fa65a", biomes: true, side: "#6a5236", border: "#ffffff", borderWidth: 1.2, dot: "#7fa65a", accent: "#ff5a36", text: "#ffffff", card: "#10293a", cardText: "#ffffff", radius: 14, deco: ["clouds"], isLight: false },
  papercut: { id: "papercut", name: "Papercut", sea: "#2f4858", sky: ["#26394a", "#5b7f93"], land: "#f6ae2d", lands: ["#f6ae2d", "#f26419", "#86bbd8", "#fff1d0", "#8ac926"], side: "#ffffff", border: "#ffffff", borderWidth: 2.4, coast: { color: "#ffffff", width: 5 }, dot: "#f6ae2d", accent: "#e01e5a", text: "#ffffff", card: "#ffffff", cardText: "#2f4858", radius: 6, deco: [], isLight: false },
};

/** Any CSS colour → #rrggbb, so tokens such as oklch() work in WebGL too. */
export function toHex(css: string): string {
  if (/^#[0-9a-f]{6}$/i.test(css) || typeof document === "undefined") return css;
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return "#888888";
  g.fillStyle = "#888";
  g.fillStyle = css;
  g.fillRect(0, 0, 1, 1);
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
  return `#${[r, gr, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

/** Mix two #rrggbb colours; t = 0 gives a, 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** The active theme with every colour as #rrggbb, so canvas and WebGL agree. */
export function resolveTheme(theme: MapThemeId | "auto", el: HTMLElement, accent?: string): MapTheme {
  let t: MapTheme;
  if (theme === "auto" || !MAP_THEMES[theme]) {
    const css = getComputedStyle(el);
    const v = (n: string, f: string) => toHex(css.getPropertyValue(n).trim() || f);
    const bg = v("--mr-background", "#ffffff"), fg = v("--mr-foreground", "#111111"), land = v("--mr-land", "#dddddd");
    const isLight = parseInt(bg.slice(3, 5), 16) > 127;
    t = {
      id: "auto", name: "Site", sea: bg, sky: [mix(bg, fg, 0.12), bg], land, side: mix(land, fg, 0.25), border: v("--mr-region-stroke", "#ffffff"), borderWidth: 1.2,
      dot: v("--mr-dot", "#bbbbbb"), accent: v("--mr-accent", "#6366f1"), text: fg, card: fg, cardText: bg, radius: 18, deco: [], isLight,
    };
  } else t = { ...MAP_THEMES[theme] };
  if (accent) t.accent = toHex(accent);
  return t;
}

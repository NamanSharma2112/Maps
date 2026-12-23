/**
 * Renders the theme thumbnails in src/demo/looks from the real map, through the embed page.
 * Needs Playwright and a running dev server:  npx vite --port 5173   then   node scripts/render-looks.mjs
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] ?? "http://127.0.0.1:5173/";
const VIEW = { blocks: "tilt", cartoon: "tilt", neon: "tilt", papercut: "tilt", candy: "tilt", sand: "tilt", terrain: "globe", light: "globe", dark: "globe" };
const THEMES = ["blocks", "cartoon", "terrain", "treasure", "neon", "papercut", "candy", "atlas", "blueprint", "chalk", "midnight", "dark", "light", "sand"];
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const base2 = { captionStyle: "none", progress: false, resolution: 720, loop: false };
const mark = (label, lat, lng, icon) => ({ label, lat, lng, icon });
// thumbnails for templates whose subject is not a route
const SCENES = {
  history: { ...base2, stops: [], theme: "dark", years: true, yearFrom: 1950, yearTo: 1990, yearSeconds: 26, vehicle: "none" },
  landmarks: { ...base2, stops: [{ kind: "city", value: "Cairo", depth: 4 }], theme: "atlas", places: [mark("Colosseum", 41.89, 12.49, "🏛️"), mark("Pyramids", 29.98, 31.13, "🐫"), mark("Petra", 30.33, 35.44, "🏜️"), mark("Hagia Sophia", 41.01, 28.98, "🕌")] },
  visited: { ...base2, stops: [{ kind: "country", value: "Italy", depth: 2.4 }], theme: "light", view: "globe", tilt: 20, highlights: ["India", "France", "Spain", "Egypt", "Norway", "Kenya"].map((country, i) => ({ country, color: ["#ff4d5e", "#ff9f1c", "#ffd23e", "#2ec27e", "#4c6fff", "#a259ff"][i] })) },
};
const only = process.argv.slice(3);
const queue = [...THEMES, ...Object.keys(SCENES)].filter((n) => !only.length || only.includes(n));
await Promise.all([0, 1, 2].map(async () => {
  for (let theme = queue.shift(); theme; theme = queue.shift()) {
    const scene = SCENES[theme];
    const project = scene ?? {
      stops: [{ kind: "city", value: "New Delhi", depth: 4.5 }, { kind: "city", value: "Bangkok", depth: 4.5 }], theme, view: VIEW[theme] ?? "flat",
      variant: theme === "blocks" ? "blocks" : "solid", captionStyle: "none", progress: false, resolution: 720, tilt: 50, routeStyle: "solid", loop: false, speed: 0.25,
    };
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    await page.goto(`${base}#embed=${Buffer.from(JSON.stringify(project)).toString("base64url")}`);
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(scene ? (theme === "history" ? 7600 : 5200) : 20800); // quarter speed: 5.2 s in, mid-flight on the second leg
    await page.locator("canvas").screenshot({ path: `src/demo/looks/${theme}.jpg`, type: "jpeg", quality: 72 });
    await page.close();
  }
}));
await browser.close();

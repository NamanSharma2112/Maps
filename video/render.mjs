/**
 * node video/render.mjs stills <tall|wide> <outDir> 0.5,1.4,3
 * node video/render.mjs frames <tall|wide> <outDir> [workers] [step]
 * Needs Playwright and `npx vite --port 5173` running.
 */
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync, existsSync, renameSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [mode, layout, dir, arg = "4", stepArg = "1"] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const { default: T } = await import("./timeline.json", { with: { type: "json" } });
const total = Math.round(T.seconds * T.fps), step = Number(stepArg);
const jobs = mode === "stills" ? arg.split(",").map((t) => [Number(t), `${dir}/${layout}-${t}.jpg`])
  : Array.from({ length: Math.ceil(total / step) }, (_, i) => [(i * step) / T.fps, `${dir}/${String(i).padStart(4, "0")}.jpg`]);
const n = mode === "stills" ? 2 : Number(arg), size = Math.ceil(jobs.length / n);
// one browser per stretch of the film: neighbouring frames share their 3D scenes
await Promise.all(Array.from({ length: n }, async (_, w) => {
  const mine = jobs.slice(w * size, (w + 1) * size).filter(([, f]) => mode === "stills" || !existsSync(f));
  if (!mine.length) return;
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage();
  p.on("pageerror", (e) => { console.error("page error:", e.message); process.exitCode = 1; });
  await p.goto(`http://127.0.0.1:5173/video/?layout=${layout}`);
  await p.waitForFunction(() => window.film);
  await p.evaluate(() => window.film.ready);
  for (const [t, file] of mine) {
    const data = await p.evaluate((t) => { window.film.draw(t); return document.querySelector("canvas").toDataURL("image/jpeg", 0.97); }, t);
    writeFileSync(`${file}.part`, Buffer.from(data.slice(data.indexOf(",") + 1), "base64")); // rename so a stopped run never leaves half a frame
    renameSync(`${file}.part`, file);
  }
  await b.close();
}));

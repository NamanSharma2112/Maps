import type { CSSProperties } from "react";

/* Voxel scenery for the landing page: drawn from code, in the Block world theme's palette. */

const COLS = 160, ROWS = 13, CELL = 12;
const TAU = Math.PI * 2;
const rand = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
// whole waves per tile, so the strip repeats without a seam
const surface = (x: number) => 6 + Math.round(1.5 * Math.sin((TAU * 2 * x) / COLS) + 1.1 * Math.sin((TAU * 5 * x) / COLS + 1.3));

const buildGround = (solid: boolean) => {
  const d: Record<string, string> = {};
  const put = (k: string, x: number, y: number) => { d[k] = (d[k] ?? "") + `M${x * CELL} ${y * CELL}h${CELL}v${CELL}h-${CELL}z`; };
  for (let x = 0; x < COLS; x++) {
    const top = surface(x);
    for (let y = top; y < ROWS; y++) {
      const depth = y - top, r = rand(x, y);
      if (solid && depth > 2 && r > 0.3) { put("deep", x, y); continue; }
      if (!solid && depth > 2 && r < (depth - 2) / 3.6) continue; // break up into the page
      if (depth === 0) put(r > 0.55 ? "grass" : "grass2", x, y);
      else if (depth === 1 && r > 0.62) put("grass2", x, y);
      else if (depth > 2 && r > 0.75 && !solid) put("stone", x, y);
      else put(r > 0.45 ? "soil" : "soil2", x, y);
    }
  }
  for (const x of [9, 31, 38, 66, 91, 118, 124, 149]) {
    const g = surface(x);
    put("trunk", x, g - 1);
    for (const dx of [-1, 0, 1]) { put(dx === 1 ? "leaf2" : "leaf", x + dx, g - 2); put(dx === -1 ? "leaf" : "leaf2", x + dx, g - 3); }
    put("leaf", x, g - 4);
  }
  return Object.entries(d);
};
const GROUND = buildGround(false), SOLID = buildGround(true);

/** Strip of blocky land that ends the hero. */
export function Ground({ solid = false }: { solid?: boolean }) {
  return (
    <svg className="ground" width="100%" height={ROWS * CELL} aria-hidden="true" shapeRendering="crispEdges">
      <defs>
        <pattern id={solid ? "ground-solid" : "ground"} width={COLS * CELL} height={ROWS * CELL} patternUnits="userSpaceOnUse">
          {(solid ? SOLID : GROUND).map(([k, d]) => <path key={k} className={`ground__${k}`} d={d} />)}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${solid ? "ground-solid" : "ground"})`} />
    </svg>
  );
}

const CLOUDS: [left: string, top: number, size: number][] = [["6%", 34, 1], ["45%", 66, 0.7], ["86%", 30, 0.85]];
/** Clouds by day, stars at night (chosen in CSS). */
export function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      {CLOUDS.map(([left, top, size]) => (
        <svg key={left} className="cloud" viewBox="0 0 12 4" width={168 * size} height={56 * size} style={{ left, top } as CSSProperties} shapeRendering="crispEdges">
          <path d="M4 0h4v1h2v1h2v1H0V2h2V1h2z" /><path className="cloud__under" d="M0 3h12v1H0z" />
        </svg>
      ))}
      <svg className="stars" width="100%" height="100%" shapeRendering="crispEdges">
        {Array.from({ length: 70 }, (_, i) => i).filter((i) => rand(i, 3) > 0.5 || rand(i, 9) < 0.17).map((i) => <rect key={i} x={`${rand(i, 3) * 100}%`} y={`${rand(i, 9) * 72}%`} width={i % 5 ? 3 : 5} height={i % 5 ? 3 : 5} opacity={0.25 + 0.6 * rand(i, 5)} />)}
      </svg>
    </div>
  );
}

// 10 × 10 pixel drawings; letters name a colour class
const ART = {
  pin: ["..aaaaaa..", ".aaaaaaaa.", ".aaabbaaa.", ".aaabbaaa.", ".aaaaaaaa.", "..aaaaaa..", "...aaaa...", "....aa....", ".ccccccccc", "..ccccccc."],
  palette: ["aaabbbcccc", "aaabbbcccc", "aaabbbcccc", "dddeeeaaaa", "dddeeeaaaa", "dddeeeaaaa", "bbbcccdddd", "bbbcccdddd", "bbbcccdddd", ".........."],
  film: ["d.dd.dd.dd", "dddddddddd", "dbbbbbbbbd", "dbbabbbbbd", "dbbaaabbbd", "dbbaaaabbd", "dbbaaabbbd", "dbbabbbbbd", "dddddddddd", "d.dd.dd.dd"],
} as const;
export function PixelIcon({ name }: { name: keyof typeof ART }) {
  return (
    <svg className={`pixel pixel--${name}`} viewBox="0 0 10 10" width={60} height={60} aria-hidden="true" shapeRendering="crispEdges">
      {ART[name].flatMap((row, y) => [...row].map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} className={`pixel__${c}`} x={x} y={y} width={1} height={1} />)))}
    </svg>
  );
}

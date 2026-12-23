import { BIOME_COLORS, biomeAt, noise } from "./terrain";
import { mix } from "./themes";
import type { MapTheme } from "./themes";

const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};

/** Repeating sea tile for a theme (waves, graph paper, parchment, pixel water…), or null for flat colour. */
export function seaTile(theme: MapTheme): HTMLCanvasElement | null {
  const S = 256;
  const [c, g] = canvasOf(S, S);
  g.fillStyle = theme.sea;
  g.fillRect(0, 0, S, S);
  if (theme.id === "blocks") {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      g.fillStyle = mix(theme.sea, noise(x * 0.9, y * 2.1) > 0.5 ? "#ffffff" : "#0b2a8a", 0.05 + 0.09 * noise(x + 31, y + 7));
      g.fillRect(x * 16, y * 16, 16, 16);
    }
    return c;
  }
  if (theme.deco.includes("waves")) {
    g.strokeStyle = "rgba(255,255,255,.6)";
    g.lineWidth = 5;
    g.lineCap = "round";
    for (const [x, y] of [[30, 50], [150, 110], [60, 190]]) {
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 11, y - 13, x + 22, y);
      g.quadraticCurveTo(x + 33, y - 13, x + 44, y);
      g.stroke();
    }
    return c;
  }
  if (theme.deco.includes("grid")) {
    g.strokeStyle = mix(theme.sea, theme.border, theme.id === "neon" ? 0.4 : theme.id === "atlas" ? 0.18 : 0.26);
    for (let i = 0; i <= 4; i++) {
      g.lineWidth = i === 0 || i === 4 ? 3 : 1.2;
      const v = (i * S) / 4;
      g.beginPath(); g.moveTo(v, 0); g.lineTo(v, S); g.moveTo(0, v); g.lineTo(S, v); g.stroke();
    }
    return c;
  }
  if (theme.deco.includes("paper")) {
    // soft blotches that wrap at the tile edge
    for (let i = 0; i < 46; i++) {
      const x = noise(i * 3.7, 1) * S, y = noise(2, i * 5.3) * S, r = 14 + noise(i, i) * 50;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, i % 2 ? "rgba(120,80,30,.08)" : "rgba(255,244,214,.12)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(0, 0, S, S);
      }
    }
    return c;
  }
  if (theme.deco.includes("chalk")) {
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(255,255,255,${0.015 + 0.04 * noise(i, 3)})`;
      g.fillRect((i * 97.3) % S, (i * 57.7) % S, 1 + (i % 9), 1);
    }
    return c;
  }
  return null;
}

let biomeCanvas: HTMLCanvasElement | null = null;
/** Equirectangular climate map, softly blended. */
export function biomeMap(): HTMLCanvasElement {
  if (biomeCanvas) return biomeCanvas;
  const W = 720, H = 360;
  const [small, g] = canvasOf(W, H);
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const lng = (x / W) * 360 - 180, lat = 90 - (y / H) * 180;
    // jitter the lookup so climate edges look natural
    const c = BIOME_COLORS[biomeAt(lng + (noise(x * 0.4, y * 0.4) - 0.5) * 3, lat + (noise(y * 0.4, x * 0.4) - 0.5) * 3)];
    const shade = 0.9 + 0.16 * noise(x * 0.25, y * 0.25);
    const o = (y * W + x) * 4;
    for (let i = 0; i < 3; i++) img.data[o + i] = Math.min(255, parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * shade * (i === 1 ? 0.97 : 0.92));
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const [big, b] = canvasOf(W * 2, H * 2);
  b.filter = "blur(2.5px)";
  b.drawImage(small, 0, 0, W * 2, H * 2);
  biomeCanvas = big;
  return big;
}

/** 16×16 grain with a darker rim, so neighbouring blocks read as separate cubes. */
export function blockGrain(): HTMLCanvasElement {
  const [c, g] = canvasOf(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const rim = x === 0 || y === 0 || x === 15 || y === 15 ? 0.84 : 1;
    const v = Math.round(255 * rim * (0.87 + 0.13 * noise(x * 1.7 + 3, y * 1.7 + 11)));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

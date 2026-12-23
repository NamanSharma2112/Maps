import { noise } from "./terrain";
import { mix } from "./themes";
import type { MapTheme } from "./themes";

/** Canvas drawing shared by the video map and the 3D maps: vehicles, markers, decorations. */
export type VehicleKind = "plane" | "car" | "train" | "ship" | "rocket" | "dot" | "none";
export type MarkerIcon = "pin" | "star" | "heart" | "flag" | "dot";

type Ctx = CanvasRenderingContext2D;

const poly = (g: Ctx, p: number[]) => {
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
};

/** Draw a traveller at (x, y) heading along `angle`. Anything that is not a built-in kind is drawn as text, so emoji work. */
export function drawVehicle(g: Ctx, kind: string, x: number, y: number, angle: number, s: number, accent: string, t = 0) {
  if (kind === "none") return;
  g.save();
  g.translate(x, y);
  const paint = (fill: string) => {
    g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 6 * s; g.shadowOffsetY = 2 * s;
    g.fillStyle = fill; g.fill();
    g.shadowColor = "transparent";
    g.lineWidth = 1.4; g.strokeStyle = accent; g.lineJoin = "round"; g.stroke();
  };
  if (kind === "dot") {
    g.fillStyle = accent; g.beginPath(); g.arc(0, 0, 5 * s, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 2.2 * s, 0, 7); g.fill();
  } else if (kind === "plane" || kind === "rocket" || kind === "ship" || kind === "car" || kind === "train") {
    g.rotate(angle);
    g.scale(s, s);
    if (kind === "plane") {
      poly(g, [14, 0, 4, -2.2, -2, -12, -5.5, -12, -2, -2.4, -9, -2.2, -12, -6.5, -14, -6.5, -12, 0, -14, 6.5, -12, 6.5, -9, 2.2, -2, 2.4, -5.5, 12, -2, 12, 4, 2.2]);
      paint("#fff");
    } else if (kind === "rocket") {
      const f = 6 + 3 * Math.sin(t * 40);
      poly(g, [-9, -3, -9 - f, 0, -9, 3]); g.fillStyle = "#ffb020"; g.fill();
      g.beginPath(); g.moveTo(15, 0); g.quadraticCurveTo(8, -6, -5, -4.6); g.lineTo(-11, -9); g.lineTo(-9, 0); g.lineTo(-11, 9); g.lineTo(-5, 4.6); g.quadraticCurveTo(8, 6, 15, 0); g.closePath();
      paint("#fff");
      g.fillStyle = accent; g.beginPath(); g.arc(4, 0, 2.2, 0, 7); g.fill();
    } else if (kind === "ship") {
      g.beginPath(); g.moveTo(15, 0); g.quadraticCurveTo(7, -6, -4, -6); g.lineTo(-13, -4.6); g.lineTo(-13, 4.6); g.lineTo(-4, 6); g.quadraticCurveTo(7, 6, 15, 0); g.closePath();
      paint("#fff");
      g.fillStyle = accent; g.fillRect(-9, -3, 7, 6); g.fillRect(1, -2, 4, 4);
    } else if (kind === "car") {
      g.beginPath(); g.roundRect(-11, -5.6, 22, 11.2, 4); paint(accent);
      g.strokeStyle = "#fff"; g.stroke();
      g.fillStyle = "rgba(255,255,255,.92)"; g.fillRect(2, -4, 3.4, 8); g.fillRect(-7.4, -4, 2.4, 8);
    } else {
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.roundRect(2 - i * 11.5, -4.4, 10.5, 8.8, i ? 1.5 : [1.5, 4, 4, 1.5]); paint(i ? "#fff" : accent);
        g.fillStyle = i ? accent : "#fff"; g.fillRect(4 - i * 11.5, -1, 6, 2);
      }
    }
  } else {
    if (Math.abs(angle) < Math.PI / 2) g.scale(-1, 1); // most travel emoji face left
    g.font = `${30 * s}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(kind, 0, Math.sin(t * 8) * 1.5 * s);
  }
  g.restore();
}

/** A place marker whose tip or centre sits on (x, y). Returns how far its label should sit below. */
export function drawMarker(g: Ctx, icon: string, x: number, y: number, s: number, color: string, outline = "#ffffff"): number {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = "round";
  g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 8 * s; g.shadowOffsetY = 2 * s;
  let below = 16;
  if (icon === "pin") {
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-4, -10, -13, -15, -13, -26); g.arc(0, -26, 13, Math.PI, 0); g.bezierCurveTo(13, -15, 4, -10, 0, 0); g.closePath();
    g.fillStyle = color; g.fill(); g.shadowColor = "transparent"; g.lineWidth = 2.5; g.strokeStyle = outline; g.stroke();
    g.fillStyle = outline; g.beginPath(); g.arc(0, -26, 5, 0, 7); g.fill();
    below = 10;
  } else if (icon === "star" || icon === "heart" || icon === "dot") {
    if (icon === "star") poly(g, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 7 : 16, a = (i * Math.PI) / 5 - Math.PI / 2; return [r * Math.cos(a), r * Math.sin(a)]; }).flat());
    else if (icon === "heart") { g.beginPath(); g.moveTo(0, 13); g.bezierCurveTo(-20, -1, -13, -16, 0, -7); g.bezierCurveTo(13, -16, 20, -1, 0, 13); g.closePath(); }
    else { g.beginPath(); g.arc(0, 0, 8, 0, 7); }
    g.fillStyle = color; g.fill(); g.shadowColor = "transparent"; g.lineWidth = 2.5; g.strokeStyle = outline; g.stroke();
    below = icon === "dot" ? 12 : 20;
  } else if (icon === "flag") {
    g.fillStyle = outline; g.fillRect(-1.5, -38, 3, 38);
    g.beginPath(); g.moveTo(1.5, -38); g.quadraticCurveTo(12, -43, 26, -36); g.lineTo(26, -20); g.quadraticCurveTo(12, -27, 1.5, -22); g.closePath();
    g.fillStyle = color; g.fill(); g.shadowColor = "transparent"; g.lineWidth = 2; g.strokeStyle = outline; g.stroke();
    below = 10;
  } else {
    // emoji, or any short text, on a badge
    g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fillStyle = outline; g.fill();
    g.shadowColor = "transparent"; g.lineWidth = 3; g.strokeStyle = color; g.stroke();
    g.fillStyle = "#111";
    g.font = `${[...icon].length > 2 ? 14 : 23}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(icon.slice(0, 8), 0, 1.5);
    below = 26;
  }
  g.restore();
  return below * s;
}

/** Text with an outline in the ground colour, so it reads on any map. */
export function haloText(g: Ctx, text: string, x: number, y: number, fill: string, halo: string, width: number) {
  g.lineJoin = "round";
  g.lineWidth = width;
  g.strokeStyle = halo;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

export function drawCompass(g: Ctx, x: number, y: number, r: number, ink: string, accent: string, bearing = 0) {
  g.save();
  g.translate(x, y);
  g.rotate((-bearing * Math.PI) / 180);
  g.strokeStyle = ink;
  g.lineWidth = r * 0.03;
  for (const q of [0.62, 0.7]) { g.beginPath(); g.arc(0, 0, r * q, 0, 7); g.stroke(); }
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * Math.PI) / 4);
    const len = i % 2 ? 0.55 : 1;
    poly(g, [0, -r * len, r * 0.13, 0, 0, 0]); g.fillStyle = i === 0 ? accent : ink; g.fill();
    poly(g, [0, -r * len, -r * 0.13, 0, 0, 0]); g.fillStyle = "rgba(255,248,225,.9)"; g.fill(); g.lineWidth = r * 0.015; g.stroke();
    g.restore();
  }
  g.restore();
}

export function drawCloud(g: Ctx, x: number, y: number, s: number, blocky: boolean) {
  if (blocky) {
    g.fillRect(x - 3 * s, y, 6 * s, 1.1 * s);
    g.fillRect(x - 2 * s, y - 1.1 * s, 3 * s, 1.1 * s);
    return;
  }
  g.beginPath();
  for (const [dx, dy, r] of [[-1.7, 0, 0.9], [-0.6, -0.6, 1.25], [0.8, -0.35, 1.05], [1.9, 0.1, 0.75]]) { g.moveTo(x + dx * s + r * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); }
  g.fill();
}

/** Sky behind a 3D view: gradient, and stars where the theme has them. */
export function drawSky(g: Ctx, theme: MapTheme, w: number, h: number, globe: boolean, unit: number, t = 0) {
  const sky = g.createLinearGradient(0, 0, 0, h * (globe ? 1 : 0.6));
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(1, theme.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (!theme.deco.includes("stars")) return;
  g.fillStyle = "#fff";
  for (let j = 0; j < 160; j++) {
    g.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.8 + j * 2.4));
    const r = (0.8 + 1.8 * noise(j, 8)) * unit;
    g.fillRect(noise(j * 9.1, 2) * w, noise(3, j * 7.7) * h, r, r);
  }
  g.globalAlpha = 1;
}

/** Glow around a globe's edge: air on daylight themes, the accent colour on dark ones. */
export function drawHalo(g: Ctx, theme: MapTheme, disc: { x: number; y: number; r: number }) {
  const airy = theme.isLight || theme.deco.includes("clouds");
  const glow = g.createRadialGradient(disc.x, disc.y, disc.r * 0.96, disc.x, disc.y, disc.r * 1.16);
  glow.addColorStop(0, mix(theme.sky[1], airy ? "#ffffff" : theme.accent, airy ? 0.8 : 0.5));
  glow.addColorStop(1, `${theme.sky[1]}00`);
  g.fillStyle = glow;
  g.beginPath();
  g.arc(disc.x, disc.y, disc.r * 1.16, 0, 7);
  g.fill();
}

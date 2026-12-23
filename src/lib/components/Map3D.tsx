import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { findCountry, getCountryRegions } from "../data/world";
import { locate } from "../data/regions";
import type { Region } from "../data/regions";
import { distanceKm, greatCircle } from "../utils/geo";
import { useElementSize, useInView, useReducedMotion } from "../utils/hooks";
import { cx } from "../utils/cx";
import { MAP_THEMES, resolveTheme, toHex } from "../engine/themes";
import type { MapThemeId } from "../engine/themes";
import { CANON } from "../engine/grid";
import { drawHalo, drawMarker, drawSky, haloText } from "../engine/draw";
import type { CountryState, Scene3D } from "../engine/scene3d";
import type { LatLng, MapArc } from "../types";
import type { VideoHighlight, VideoPoint } from "./VideoMap";
import { MapControls } from "./MapControls";
import { MapSkeleton } from "./MapSkeleton";

export interface Map3DProps {
  /** A globe, or a raised map seen at an angle. Default "globe". */
  shape?: "globe" | "flat";
  /** Any of `MAP_THEMES`, or "auto" to follow the page's --mr-* tokens. Default "auto". */
  theme?: MapThemeId | "auto";
  /** Smooth raised countries or voxel blocks. Defaults to the one the theme was drawn for. */
  variant?: "solid" | "blocks";
  markers?: VideoPoint[];
  arcs?: MapArc[];
  /** Countries in their own colour. */
  highlights?: VideoHighlight[];
  /** Where the camera starts. `zoom` 1 shows the whole world. */
  initialView?: LatLng & { zoom?: number };
  /** Camera angle from straight down, 0–75. Default 45. */
  tilt?: number;
  /** Degrees per second. Stops while the user is in control. Default 6 on a globe, 0 flat. */
  autoRotate?: number;
  /** Height multiplier for land and mountains. Default 1. */
  relief?: number;
  /** Block edge for "blocks": 2 is fine, 6 is chunky. Default 3. */
  blockSize?: number;
  /** Width / height. Default 1.6. */
  aspect?: number;
  /** Paint sky behind the map. Off leaves it transparent. Default true. */
  sky?: boolean;
  /** Zoom buttons. Default true. */
  controls?: boolean;
  onCountryClick?: (region: Region) => void;
  className?: string;
  style?: CSSProperties;
  "aria-label"?: string;
}

const NO_POINTS: VideoPoint[] = [];
const NO_ARCS: MapArc[] = [];
const NO_PAINT: VideoHighlight[] = [];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Interactive 3D world: drag to turn or pan, Ctrl/⌘ + scroll or the buttons to zoom. */
export function Map3D({
  shape = "globe", theme = "auto", variant: variantProp, markers = NO_POINTS, arcs = NO_ARCS, highlights = NO_PAINT,
  initialView = { lat: 20, lng: 60 }, tilt = 45, autoRotate = shape === "globe" ? 6 : 0, relief = 1, blockSize = 3, aspect = 1.6, sky = true, controls = true,
  onCountryClick, className, style, "aria-label": ariaLabel = shape === "globe" ? "3D globe" : "3D world map",
}: Map3DProps) {
  const [wrapRef, size] = useElementSize<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Scene3D | null>(null);
  const cam = useRef({ lng: initialView.lng, lat: initialView.lat, k: initialView.zoom ?? 1, goal: initialView.zoom ?? 1 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const held = useRef(0);
  const [state, setState] = useState<"loading" | "ready" | "unsupported">("loading");
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);
  const reduced = useReducedMotion();
  const inView = useInView(wrapRef);
  const variant = variantProp ?? (theme !== "auto" && MAP_THEMES[theme].variant === "blocks" ? "blocks" : "solid");

  const dpr = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(size.width * dpr), H = Math.round((size.width / aspect) * dpr);
  const pxPerRad = useMemo(() => {
    if (shape === "flat") return W / 5.41; // Equal Earth is 5.41 radians wide
    const F = H / 2 / Math.tan((35 * Math.PI) / 360), r = 0.43 * Math.min(W, H);
    return r > 0 ? F / (Math.sqrt((F / r) ** 2 + 1) - 1) : 1;
  }, [shape, W, H]);
  const dims = useRef({ W, H, pxPerRad });
  dims.current = { W, H, pxPerRad };
  const sized = W > 20;

  useEffect(() => {
    if (!sized) return;
    let dead = false;
    let made: Scene3D | null = null;
    setState("loading");
    import("../engine/scene3d").then(({ Scene3D: Engine }) => {
      if (dead || !wrapRef.current) return;
      const d = dims.current;
      try {
        made = new Engine({ shape, variant, theme: resolveTheme(theme, wrapRef.current), width: d.W, height: d.H, baseScale: d.pxPerRad / CANON, blockSize, relief, sea: true, detail: "low" });
        engine.current = made;
        setState("ready");
      } catch { setState("unsupported"); }
    });
    return () => { dead = true; engine.current = null; made?.dispose(); };
  }, [sized, shape, variant, theme, blockSize, relief, wrapRef]);

  useEffect(() => { if (state === "ready") engine.current?.resize(W, H, pxPerRad / CANON); }, [state, W, H, pxPerRad]);

  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (state !== "ready" || !inView || !canvas || !wrap) return;
    const ctx = canvas.getContext("2d")!;
    const pal = resolveTheme(theme, wrap);
    const font = `${pal.font ? `${pal.font}, ` : ""}${getComputedStyle(wrap).fontFamily || "system-ui"}`;
    const paint = new Map<string, CountryState>();
    for (const h of highlights) { const c = findCountry(h.country, "low"); if (c) paint.set(c.id, { color: toHex(h.color || pal.accent), amount: 1, rise: 0.5 }); }
    const lines = arcs.map((a) => ({ a, pts: greatCircle(a.from, a.to, 80), h: clamp(distanceKm(a.from, a.to) / 9000, 0.03, 1) * 46, color: toHex(a.color ?? pal.accent) }));
    const halo = parseInt(pal.text.slice(3, 5), 16) > 160 ? "rgba(10,20,40,.72)" : pal.sky[1];
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const s = engine.current;
      if (!s) return;
      const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000, c = cam.current;
      last = now;
      if (autoRotate && !reduced && !drag.current && now - held.current > 2500) c.lng += autoRotate * dt * (shape === "globe" ? 1 : 0.4) / c.k;
      c.lng = ((c.lng + 540) % 360) - 180;
      c.k += (c.goal - c.k) * Math.min(1, dt * 9);
      s.setCamera({ lng: c.lng, lat: c.lat, k: c.k, tilt, bearing: 0 });
      s.setCountries(paint);
      const unit = Math.min(W, H) / 640;
      ctx.clearRect(0, 0, W, H);
      if (sky) drawSky(ctx, pal, W, H, shape === "globe", unit, reduced ? 0 : t);
      const disc = s.disc();
      if (disc && sky) drawHalo(ctx, pal, disc);
      s.render(reduced ? 0 : t);
      ctx.drawImage(s.canvas, 0, 0);
      ctx.lineCap = "round";
      lines.forEach(({ a, pts, h, color }, i) => {
        const n = pts.length - 1;
        const run = (from: number, to: number) => {
          ctx.beginPath();
          let pen = false;
          for (let q = Math.floor(from); q <= Math.ceil(to); q++) {
            const v = s.project(pts[q][0], pts[q][1], h * Math.sin((Math.PI * q) / n));
            if (!v.visible) { pen = false; continue; }
            if (pen) ctx.lineTo(v.x, v.y); else ctx.moveTo(v.x, v.y);
            pen = true;
          }
          ctx.stroke();
        };
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.4; ctx.lineWidth = 1.6 * unit; run(0, n);
        ctx.globalAlpha = 1; ctx.lineWidth = 3 * unit;
        const p = reduced ? 1 : ((t - (a.delay ?? i * 0.4)) / 2.6) % 1.4;
        if (reduced) run(0, n); else if (p > 0) run(n * clamp(p - 0.35, 0, 1), n * clamp(p, 0, 1));
      });
      for (const m of markers) {
        const v = s.project(m.lng, m.lat, 1);
        if (!v.visible) continue;
        const drop = drawMarker(ctx, m.icon || "pin", v.x, v.y, unit * 0.85, m.color ? toHex(m.color) : pal.accent);
        if (m.label) {
          ctx.font = `600 ${15 * unit}px ${font}`;
          ctx.textAlign = "center"; ctx.textBaseline = "top";
          haloText(ctx, m.label, v.x, v.y + drop, pal.text, halo, 4 * unit);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [state, inView, theme, markers, arcs, highlights, W, H, tilt, autoRotate, reduced, shape, sky, wrapRef]);

  const zoom = (f: number) => { held.current = performance.now(); cam.current.goal = clamp(cam.current.goal * f, 1, 14); };
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    // the page scrolls as usual; Ctrl/⌘ + scroll (or a trackpad pinch) zooms
    const onWheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.004)); } };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const turn = (dx: number, dy: number) => {
    const c = cam.current, deg = (180 / Math.PI) / (pxPerRad / dpr) / c.k;
    held.current = performance.now();
    c.lng -= (dx * deg) / Math.max(0.3, shape === "globe" ? Math.cos((c.lat * Math.PI) / 180) : 1);
    c.lat = clamp(c.lat + dy * deg, -80, 80);
  };
  const regionAt = (e: { clientX: number; clientY: number }): Region | null => {
    const r = canvasRef.current!.getBoundingClientRect();
    const at = engine.current?.locate((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr);
    if (!at) return null;
    const list = getCountryRegions("low"), i = locate(list, at.lng, at.lat);
    return i < 0 ? null : { id: list[i].id, name: list[i].name };
  };

  return (
    <div ref={wrapRef} className={cx("mr-root mr-map3d", hover && onCountryClick && "is-pointing", className)} style={{ aspectRatio: String(aspect), ...style }}>
      {state === "loading" && <MapSkeleton shape={shape === "globe" ? "globe" : "map"} aspect={aspect} label="Loading 3D map" style={{ position: "absolute", inset: 0 }} />}
      {state === "unsupported" && <div className="mr-map--empty" role="note">This browser cannot show 3D maps (WebGL 2 is off).</div>}
      <canvas
        ref={canvasRef} width={W} height={H} role="img" aria-label={`${ariaLabel}. Arrow keys turn it, plus and minus zoom.`} tabIndex={0} hidden={state === "unsupported"}
        onKeyDown={(e) => {
          const step: Record<string, [number, number]> = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] };
          if (step[e.key]) { e.preventDefault(); turn(...step[e.key]); } else if (e.key === "+" || e.key === "=") zoom(1.4); else if (e.key === "-") zoom(1 / 1.4);
        }}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, moved: false }; }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) { const r = regionAt(e), b = e.currentTarget.getBoundingClientRect(); setHover(r ? { name: r.name, x: e.clientX - b.left, y: e.clientY - b.top } : null); return; }
          if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
          if (!d.moved) setHover(null);
          d.moved = true;
          turn(e.clientX - d.x, e.clientY - d.y);
          d.x = e.clientX; d.y = e.clientY;
        }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && !d.moved) { const r = regionAt(e); if (r) onCountryClick?.(r); } }}
        onPointerCancel={() => { drag.current = null; }}
        onPointerLeave={() => setHover(null)}
      />
      {hover && <div className="mr-tooltip is-follow" role="tooltip" style={{ left: hover.x, top: hover.y }}><div className="mr-tooltip__title">{hover.name}</div></div>}
      {controls && state === "ready" && (
        <div className="mr-map__controls">
          <MapControls onZoomIn={() => zoom(1.6)} onZoomOut={() => zoom(1 / 1.6)} onReset={() => { Object.assign(cam.current, { lng: initialView.lng, lat: initialView.lat, goal: initialView.zoom ?? 1 }); held.current = 0; }} />
        </div>
      )}
    </div>
  );
}

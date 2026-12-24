import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { geoArea, geoBounds, geoCentroid, geoEqualEarth, geoInterpolate, geoPath } from "d3-geo";
import { countryColorIndex, findCountry, getLandDots, getWorld } from "../data/world";
import { distanceKm, greatCircle } from "../utils/geo";
import { cx } from "../utils/cx";
import { POWERS, eventAt, lastChange, powersIn } from "../data/history";
import type { PowerId } from "../data/history";
import type { LatLng } from "../types";
import { MAP_THEMES, mix, resolveTheme, toHex } from "../engine/themes";
import type { MapThemeId } from "../engine/themes";
import { CANON, blockGrid } from "../engine/grid";
import type { BlockCell } from "../engine/grid";
import { BIOME_COLORS, noise } from "../engine/terrain";
import { biomeMap, seaTile } from "../engine/textures";
import { drawCloud, drawCompass, drawHalo, drawMarker, drawSky, drawVehicle, haloText } from "../engine/draw";
import type { MarkerIcon, VehicleKind } from "../engine/draw";
import type { CountryState, Scene3D } from "../engine/scene3d";

export type VideoAspect = "16:9" | "9:16" | "1:1" | "4:5";
export type VideoTheme = "auto" | MapThemeId;
/** "flat" is the 2D map, "tilt" a raised 3D map seen at an angle, "globe" a 3D globe. */
export type VideoView = "flat" | "tilt" | "globe";
export type VideoFormat = "mp4" | "webm";

/** A place shown on the map in addition to the route. */
export interface VideoPoint extends LatLng {
  label?: string;
  /** "pin", "star", "heart", "flag", "dot", or an emoji. Default "pin". */
  icon?: MarkerIcon | (string & {});
  color?: string;
}
/** Runs the calendar while the video plays, colouring countries by who governed them. */
export interface VideoHistory {
  /** First and last year, 1926 to today. */
  from: number;
  to: number;
  /** Shortest time for the whole run, in seconds. Default 20. */
  seconds?: number;
  /** Captions for major events. Default true. */
  events?: boolean;
  /** Key to the colours on screen. Default true. */
  legend?: boolean;
}
/** A country filled with its own colour throughout the video. */
export interface VideoHighlight { country: string; color?: string }

export interface VideoStop {
  /** Country name (Natural Earth) — the camera frames it and it is highlighted. */
  country?: string;
  /** Or a point to fly to. With `country`, the pin goes here instead of the country centre. */
  at?: LatLng;
  /** Zoom factor at this stop. Defaults to fitting the country, or 4 for a point. */
  zoom?: number;
  /** Caption shown while the camera holds here. Defaults to the country name. */
  label?: string;
  /** How to travel to this stop, when it differs from the map's `vehicle`. */
  vehicle?: VehicleKind | (string & {});
}

export interface VideoMapProps {
  stops: VideoStop[];
  /** Frame shape: 16:9 YouTube, 9:16 Reels / Shorts / TikTok, 1:1 and 4:5 feed posts. Default "16:9". */
  aspect?: VideoAspect;
  /** Pixels on the short side of the exported frame. Default 1080. */
  resolution?: number;
  /** The look: colours, textures, lettering. "auto" follows the page's --mr-* tokens. Default "auto". */
  theme?: VideoTheme;
  /** 2D, tilted 3D or 3D globe. 3D needs WebGL 2 and falls back to flat without it. Default "flat". */
  view?: VideoView;
  /** Camera angle in 3D views, degrees from straight down (0–75). Default 48. */
  tilt?: number;
  /** Slow camera turn in 3D views, degrees per second. Default 0. */
  orbit?: number;
  /** Height multiplier for land and mountains in 3D. Default 1. */
  relief?: number;
  /** Block edge for the "blocks" style: 2 is fine, 6 is chunky. Default 3. */
  blockSize?: number;
  /** Extra places on the map. */
  points?: VideoPoint[];
  /** Countries coloured for the whole video. */
  highlights?: VideoHighlight[];
  /** Run through up to 100 years of history. Works with or without stops. */
  history?: VideoHistory;
  /** Name the larger countries on the map. Default false. */
  countryNames?: boolean;
  /** Called when 3D is not available and the flat map is shown instead. */
  onFallback?: () => void;
  /** Overrides the theme background: "green" is chroma-key #00b140, "transparent" keeps alpha (PNG / WebM). */
  background?: "theme" | "green" | "transparent" | (string & {});
  /** Land style. Defaults to the one the theme was drawn for. */
  variant?: "solid" | "dots" | "blocks";
  /** Route between stops. Default "dashed". */
  routeStyle?: "dashed" | "solid" | "glow" | "none";
  /** What travels along the route: a built-in kind or any emoji. Default "plane". */
  vehicle?: VehicleKind | (string & {});
  /** "pill" centred under the pin, "lower-third" broadcast-style card, "big" large outlined text. Default "lower-third". */
  captionStyle?: "pill" | "lower-third" | "big" | "none";
  /** Show the running distance in captions. Default true. */
  showDistance?: boolean;
  /** Timeline bar along the bottom edge. Default true. */
  progress?: boolean;
  /** Darken the frame edges. Default true. */
  vignette?: boolean;
  /** Seconds the camera takes to fly between stops. Default 1.8. */
  flight?: number;
  /** Seconds the camera holds on each stop. Default 1.6. */
  hold?: number;
  /** Playback speed multiplier. Default 1. */
  speed?: number;
  title?: string;
  subtitle?: string;
  /** Brand colour for the route, pins and highlights. Overrides the theme accent. */
  accent?: string;
  /** End card text shown after the last stop, e.g. "Subscribe for part 2". */
  outro?: string;
  /** Small text in the bottom-right corner, e.g. your channel handle. */
  watermark?: string;
  /** Name each visited stop next to its pin. Default false. */
  pinLabels?: boolean;
  /** Extra elements layered over the canvas (not recorded), e.g. safe-zone guides. */
  children?: React.ReactNode;
  /** Play or pause the preview. Default true. */
  playing?: boolean;
  /** Called every frame with the playhead and total length, in seconds. */
  onProgress?: (time: number, duration: number) => void;
  /** Loop the preview. Default true. */
  loop?: boolean;
  /** Frames per second for recording. Default 30. */
  fps?: number;
  className?: string;
  style?: CSSProperties;
}

export interface VideoMapHandle {
  /** Restart the animation from the first stop. */
  replay: () => void;
  /**
   * Play the whole timeline once and record it. Asks for MP4 (H.264) by default and falls back to WebM
   * where the browser cannot encode it: check `blob.type`. Transparent backgrounds always use WebM.
   */
  record: (options?: { format?: VideoFormat }) => Promise<Blob>;
  /** Map position under a point of the page (e.g. a click), or null. */
  locate: (clientX: number, clientY: number) => LatLng | null;
  /** The current frame as a PNG. */
  snapshot: () => Promise<Blob>;
  /** Jump to a time in seconds. */
  seek: (seconds: number) => void;
  /** Total length of one run in seconds. */
  duration: number;
}

const SIZES: Record<VideoAspect, [number, number]> = { "16:9": [16, 9], "9:16": [9, 16], "1:1": [1, 1], "4:5": [4, 5] };
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const INTRO = 0.8; // seconds of establishing shot before the first flight
const OUTRO = 1.2;
const END_CARD = 2.2; // extra seconds when an outro card is shown
const NONE: never[] = [];
const FLARE = "#ffe14a";
const fmtKm = (km: number) => `${Math.round(km).toLocaleString("en")} km`;

/** Canvas world map with a scripted camera, made to be recorded for YouTube, Reels and Shorts. */
export const VideoMap = forwardRef<VideoMapHandle, VideoMapProps>(function VideoMap(
  {
    stops,
    aspect = "16:9",
    resolution = 1080,
    theme = "auto",
    background = "theme",
    variant: variantProp,
    view: viewProp = "flat",
    tilt = 48,
    orbit = 0,
    relief = 1,
    blockSize = 3,
    points = NONE,
    highlights = NONE,
    countryNames = false,
    history,
    onFallback,
    routeStyle = "dashed",
    vehicle = "plane",
    captionStyle = "lower-third",
    showDistance = true,
    progress = true,
    vignette = true,
    flight = 1.8,
    hold = 1.6,
    speed = 1,
    title,
    subtitle,
    accent,
    outro,
    watermark,
    pinLabels = false,
    children,
    playing = true,
    onProgress,
    loop = true,
    fps = 30,
    className,
    style,
  },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const onScreen = useRef(true);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((list) => { onScreen.current = list[list.length - 1].isIntersecting; }, { rootMargin: "64px" });
    io.observe(wrapRef.current!);
    return () => io.disconnect();
  }, []);
  const clock = useRef({ start: performance.now(), once: false, onEnd: null as null | (() => void), paused: false, pausedT: 0 });
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;
  const gl = useRef<Scene3D | null>(null);
  const toMap = useRef<((x: number, y: number) => LatLng | null) | null>(null);
  const [noGl, setNoGl] = useState(false);
  const view = noGl ? "flat" : viewProp;
  const variant = variantProp ?? (theme === "auto" ? "solid" : MAP_THEMES[theme]?.variant ?? "solid");

  const [rw, rh] = SIZES[aspect];
  const W = Math.round(rw >= rh ? (resolution * rw) / rh : resolution);
  const H = Math.round(rw >= rh ? resolution : (resolution * rh) / rw);
  const unit = Math.min(W, H) / 1080;
  const portrait = rw < rh;

  const scene = useMemo(() => {
    const world = getWorld();
    const projection = geoEqualEarth().fitExtent([[0, 0], [W, H]], { type: "Sphere" });
    // fill a tall frame when the camera travels; with no stops, keep every country in view
    if (portrait && stops.length) projection.scale(projection.scale() * 1.6);
    const path = geoPath(projection);
    const shots = stops.map((s) => {
      const c = s.country ? findCountry(s.country) : undefined;
      const pin = (s.at ? [s.at.lng, s.at.lat] : c ? geoCentroid(c) : [0, 0]) as [number, number];
      const p = projection(pin) ?? [W / 2, H / 2];
      let k = s.zoom ?? 4;
      if (!s.zoom && c) {
        const [[x0, y0], [x1, y1]] = path.bounds(c);
        k = clamp(0.5 / Math.max((x1 - x0) / W, (y1 - y0) / H), 1.2, 14);
        const b = geoBounds(c);
        if (b[1][0] - b[0][0] > 180 || b[0][0] > b[1][0]) k = Math.min(k, 2.2);
      }
      return { x: p[0], y: p[1], k, pin, label: s.label ?? c?.properties.name ?? "", id: c?.id, vehicle: s.vehicle };
    });
    const legs = shots.slice(1).map((s, i) =>
      greatCircle({ lng: shots[i].pin[0], lat: shots[i].pin[1] }, { lng: s.pin[0], lat: s.pin[1] }, 120),
    );
    const legKm = shots.slice(1).map((s, i) => distanceKm({ lng: shots[i].pin[0], lat: shots[i].pin[1] }, { lng: s.pin[0], lat: s.pin[1] }));
    return { world, projection, shots, legs, legKm };
  }, [stops, W, H, portrait]);

  // the flat map's shapes, projected once and reused every frame
  const flat = useMemo(() => {
    if (view !== "flat" || typeof Path2D === "undefined") return null;
    const { projection, world } = scene;
    const path = geoPath(projection);
    const s = projection.scale() / CANON;
    return {
      countries: world.countries.map((c) => ({ id: c.id, path: new Path2D(path(c) ?? "") })),
      borders: new Path2D(path(world.borders) ?? ""),
      land: new Path2D(path(world.land) ?? ""),
      dots: variant === "dots" ? Float32Array.from(Array.from({ length: getLandDots(1).length / 2 }, (_, i) => projection([getLandDots(1)[i * 2], getLandDots(1)[i * 2 + 1]]) ?? [0, 0]).flat()) : null,
      blocks: variant === "blocks" ? { cells: blockGrid("flat", blockSize), size: blockSize * s, scale: s } : null,
    };
  }, [scene, view, variant, blockSize]);

  const seg = flight + hold;
  const outroLen = outro ? END_CARD : 0;
  const histFrom = history?.from, histTo = history?.to, histEvents = history?.events ?? true, histLegend = history?.legend ?? true;
  const body = Math.max(Math.max(1, scene.shots.length) * seg, history ? history.seconds ?? 20 : 0);
  const duration = INTRO + body + OUTRO + outroLen;
  const speedRef = useRef(speed);

  // play / pause keeps the playhead where it is
  useEffect(() => {
    const c = clock.current;
    const now = performance.now();
    if (!playing && !c.paused) { c.pausedT = Math.max(0, ((now - c.start) / 1000) * speedRef.current); c.paused = true; }
    if (playing && c.paused) { c.start = now - (c.pausedT * 1000) / speedRef.current; c.paused = false; }
  }, [playing]);
  speedRef.current = speed;

  // the 3D scene lives outside React and is loaded only when a 3D view is used
  const pxPerRad = scene.projection.scale();
  const globePx = useMemo(() => {
    // a globe that fills 84% of the short side at zoom 1
    const F = H / 2 / Math.tan((35 * Math.PI) / 360), r = 0.42 * Math.min(W, H);
    return F / (Math.sqrt((F / r) ** 2 + 1) - 1);
  }, [W, H]);
  useEffect(() => {
    if (view === "flat") return;
    let dead = false;
    let made: Scene3D | null = null;
    import("../engine/scene3d").then(({ Scene3D: Engine }) => {
      if (dead || !wrapRef.current) return;
      try {
        made = new Engine({
          shape: view === "globe" ? "globe" : "flat",
          variant: variant === "blocks" ? "blocks" : "solid",
          theme: resolveTheme(theme, wrapRef.current, accent),
          width: W, height: H, baseScale: (view === "globe" ? globePx : pxPerRad) / CANON, blockSize, relief,
          sea: background === "theme",
        });
        gl.current = made;
      } catch {
        fallbackRef.current?.();
        setNoGl(true);
      }
    });
    return () => { dead = true; gl.current = null; made?.dispose(); };
  }, [view, variant, theme, accent, W, H, globePx, pxPerRad, blockSize, relief, background]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { alpha: true })!;
    const css = getComputedStyle(wrapRef.current!);
    const v = (n: string, f: string) => css.getPropertyValue(n).trim() || f;
    const pal = resolveTheme(theme, wrapRef.current!, accent);
    const pageFont = css.fontFamily || "system-ui, sans-serif";
    const font = pal.font ? `${pal.font}, ${pageFont}` : pageFont;
    const mono = pal.font ? font : v("--mr-font-mono", "ui-monospace, monospace");
    if (pal.font) document.fonts?.load(`600 40px ${pal.font}`).catch(() => {});
    const own = background === "theme";
    const bg = own ? pal.sea : background === "green" ? "#00b140" : background === "transparent" ? null : background;
    const three = view !== "flat";
    const overlayText = own ? pal.text : "#ffffff";
    const halo = own ? (pal.isLight === (parseInt(pal.text.slice(3, 5), 16) > 160) ? "rgba(10,20,40,.72)" : three ? pal.sky[0] : pal.sea) : "rgba(0,0,0,.7)";
    const { world, projection, shots, legs, legKm } = scene;
    const tile = own && !three ? seaTile(pal) : null;
    const seaFill = tile ? ctx.createPattern(tile, "repeat") : null;
    const biomeFill = pal.biomes && flat && !flat.blocks && !flat.dots ? biomeInFrame(projection, W, H) : null;
    const tint = new Map<string, string>();
    for (const h of highlights) { const c = findCountry(h.country); if (c) tint.set(c.id, toHex(h.color || pal.accent)); }
    const names = countryNames ? namedCountries(world.countries) : [];
    const landOf = (id: string) => (pal.lands ? pal.lands[countryColorIndex(id) % pal.lands.length] : pal.land);
    const cellColor = new Map<BlockCell, string>();
    if (flat?.blocks) for (const c of flat.blocks.cells) {
      const tone = pal.biomes ? BIOME_COLORS[c.biome] : landOf(c.id);
      cellColor.set(c, mix(tone, noise(c.x, c.y) > 0.5 ? "#ffffff" : "#000000", 0.1 * noise(c.y * 3, c.x * 3)));
    }
    const fly = shots.slice(1).map((s, i) => geoInterpolate(shots[i].pin, s.pin));
    let powers = new Map<string, PowerId>(), powerYear = -1;
    let raf = 0;

    // the globe opens facing west of the first stop and turns towards it
    const spin = (t: number): [number, number] => (shots.length ? [shots[0].pin[0] - 50 + 10 * clamp(t / INTRO, 0, 1), shots[0].pin[1] * 0.4] : [t * 10, 15]);
    const camera = (t: number) => {
      const tt = t - INTRO;
      if (tt < 0 || !shots.length) return { i: -1, p: 0, holdT: 0, x: W / 2, y: H / 2, k: 1 + 0.04 * easeOut(clamp(t / INTRO, 0, 1)), at: spin(t) };
      const i = Math.min(shots.length - 1, Math.floor(tt / seg));
      const local = tt - i * seg;
      const to = shots[i];
      const from = i === 0 ? { x: W / 2, y: H / 2, k: 1.04 } : shots[i - 1];
      const p = ease(clamp(local / flight, 0, 1));
      const start = spin(INTRO);
      const at = i === 0 ? geoInterpolate(start, to.pin)(p) : fly[i - 1](p);
      const dist = Math.hypot(to.x - from.x, to.y - from.y) / Math.max(W, H);
      const dip = Math.sin(Math.PI * p) * clamp(dist * 2.4, 0, 1.5);
      const drift = 1 + 0.03 * clamp((local - flight) / hold, 0, 1); // slow push-in while holding
      const k = Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * p - dip) * drift;
      return { i, p, holdT: clamp((local - flight) / hold, 0, 1), x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, k, at };
    };

    const draw = (now: number) => {
      // off screen: keep time but skip the work, unless a recording needs the frames
      if (!onScreen.current && !clock.current.once) { raf = requestAnimationFrame(draw); return; }
      let t = clock.current.paused ? clock.current.pausedT : Math.max(0, ((now - clock.current.start) / 1000) * speed);
      if (t > duration && !clock.current.paused) {
        if (clock.current.once) { clock.current.once = false; clock.current.onEnd?.(); clock.current.onEnd = null; }
        if (loop) { clock.current.start = now; t = 0; } else t = duration;
      }
      progressRef.current?.(Math.min(t, duration), duration);
      const cam = camera(Math.min(t, duration - OUTRO - outroLen));
      const fadeIn = easeOut(clamp(t / 0.5, 0, 1));

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
      const current = cam.i >= 0 ? shots[cam.i] : null;
      const visited = new Set(shots.slice(0, cam.i + 1).map((s) => s.id));
      const arrive = clamp(cam.p * 1.5, 0, 1);
      // history: the year on screen, and who governed what
      const year = histFrom === undefined || histTo === undefined ? null : histFrom + (histTo - histFrom) * clamp((t - INTRO) / body, 0, 1);
      if (year !== null && Math.floor(year) !== powerYear) { powerYear = Math.floor(year); powers = powersIn(powerYear); }
      const yearsPerSecond = year === null ? 1 : (histTo! - histFrom!) / body;
      const paint = (id: string): CountryState | null => {
        if (year !== null && !tint.has(id)) {
          const pw = powers.get(id), changed = lastChange(id, Math.floor(year));
          // a change flares yellow, then settles
          const flare = changed !== null && changed > histFrom! ? clamp(1 - (year - changed) / (0.9 * yearsPerSecond), 0, 1) : 0;
          if (!pw && !flare) return null;
          const color = pw ? POWERS[pw].color : FLARE;
          return { color: pw && flare ? mix(color, FLARE, flare) : color, amount: pw ? Math.max(0.82, flare) : flare, rise: 0.2 + 0.8 * flare };
        }
        if (current && id === current.id) return { color: pal.accent, amount: 0.3 + 0.7 * arrive, rise: arrive };
        if (tint.has(id)) return { color: tint.get(id)!, amount: 1, rise: 0.4 };
        if (visited.has(id)) return { color: pal.accent, amount: 0.38, rise: 0.25 };
        return null;
      };

      // ── the map itself ──
      let P: (lng: number, lat: number, lift?: number) => { x: number; y: number; visible: boolean };
      const scene3 = three ? gl.current : null;
      const bearing = orbit * Math.max(0, t - INTRO);
      if (three) {
        if (own) drawSky(ctx, pal, W, H, view === "globe", unit, t);
        P = () => ({ x: -1e4, y: -1e4, visible: false });
        if (scene3) {
          const [cx0, cy0] = view === "globe" ? cam.at : projection.invert?.([cam.x, cam.y]) ?? cam.at;
          const k = view === "globe" ? Math.max(1, cam.k * (cam.i < 0 ? 1 : pxPerRad / globePx)) : cam.k;
          scene3.setCamera({ lng: cx0, lat: cy0, k, tilt: tilt * (0.45 + 0.55 * clamp(Math.log(k) / Math.log(4), 0, 1)), bearing });
          const states = new Map<string, CountryState>();
          for (const id of year !== null ? world.countries.map((c) => c.id) : new Set([...tint.keys(), ...visited])) { const st = id && paint(id); if (st) states.set(id, st); }
          scene3.setCountries(states);
          const disc = scene3.disc();
          if (disc && own) drawHalo(ctx, pal, disc);
          scene3.render(t);
          ctx.globalAlpha = fadeIn;
          ctx.drawImage(scene3.canvas, 0, 0);
          P = (lng, lat, lift = 0) => scene3.project(lng, lat, lift);
          toMap.current = (x, y) => scene3.locate(x, y);
        }
      } else {
        if (seaFill) {
          seaFill.setTransform(new DOMMatrix([unit, 0, 0, unit, (W / 2 - cam.x * cam.k) % (256 * unit), (H / 2 - cam.y * cam.k) % (256 * unit)]));
          ctx.fillStyle = seaFill;
          ctx.fillRect(0, 0, W, H);
        }
        ctx.globalAlpha = fadeIn;
        const ox = W / 2 - cam.x * cam.k, oy = H / 2 - cam.y * cam.k;
        P = (lng, lat) => { const q = projection([lng, lat]) ?? [-1e4, -1e4]; return { x: q[0] * cam.k + ox, y: q[1] * cam.k + oy, visible: true }; };
        toMap.current = (x, y) => { const q = projection.invert?.([(x - ox) / cam.k, (y - oy) / cam.k]); return q && Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 90 ? { lng: q[0], lat: q[1] } : null; };
        const px = 1 / cam.k;
        if (flat?.blocks) {
          const { cells, size, scale } = flat.blocks;
          const s = size * cam.k, edge = Math.max(1, s * 0.12);
          for (const c of cells) {
            const x = (c.x * scale + W / 2) * cam.k + ox - s / 2, y = (c.y * scale + H / 2) * cam.k + oy - s / 2;
            if (x > W || y > H || x < -s || y < -s) continue;
            const st = paint(c.id);
            const base = cellColor.get(c)!;
            const x0 = Math.floor(x), y0 = Math.floor(y), w = Math.ceil(x + s) - x0, h = Math.ceil(y + s) - y0;
            ctx.fillStyle = st ? mix(base, st.color, st.amount * 0.85) : base;
            ctx.fillRect(x0, y0, w, h);
            if (s > 7) {
              ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fillRect(x0, y0, w, edge);
              ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.fillRect(x0, y0 + h - edge, w, edge); ctx.fillRect(x0 + w - edge, y0, edge, h);
            }
          }
        } else if (flat) {
          ctx.setTransform(cam.k, 0, 0, cam.k, ox, oy);
          ctx.lineJoin = "round";
          if (pal.coast && !flat.dots) {
            ctx.strokeStyle = pal.coast.color;
            ctx.lineWidth = pal.coast.width * 2 * unit * px;
            ctx.stroke(flat.land);
          }
          if (flat.dots) {
            const r = 2.1 * unit * px * Math.sqrt(cam.k);
            ctx.fillStyle = pal.dot;
            ctx.beginPath();
            for (let j = 0; j < flat.dots.length; j += 2) { ctx.moveTo(flat.dots[j] + r, flat.dots[j + 1]); ctx.arc(flat.dots[j], flat.dots[j + 1], r, 0, 7); }
            ctx.fill();
          } else if (biomeFill) {
            ctx.fillStyle = biomeFill;
            ctx.fill(flat.land);
          }
          for (const c of flat.countries) {
            const st = paint(c.id);
            if (!st && (flat.dots || biomeFill)) continue;
            if (!biomeFill && !flat.dots) { ctx.fillStyle = landOf(c.id); ctx.fill(c.path); }
            if (!st) continue;
            ctx.globalAlpha = fadeIn * st.amount;
            ctx.fillStyle = st.color;
            if (current && c.id === current.id) { ctx.shadowColor = st.color; ctx.shadowBlur = 40 * unit; }
            ctx.fill(c.path);
            ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
            ctx.globalAlpha = fadeIn;
          }
          if (!flat.dots) {
            ctx.strokeStyle = own ? pal.border : "rgba(255,255,255,.75)";
            ctx.lineWidth = pal.borderWidth * unit * px;
            ctx.stroke(flat.borders);
          }
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
        if (own && pal.deco.includes("clouds") && cam.k < 4) {
          ctx.fillStyle = "#fff";
          ctx.globalAlpha = fadeIn * 0.75 * clamp((4 - cam.k) / 1.5, 0, 1);
          for (let j = 0; j < 7; j++) {
            const span = W * 1.3;
            drawCloud(ctx, ((noise(j * 5, 1) * span + t * 22 * unit * (1 + (j % 3) * 0.3)) % span) - W * 0.15, (0.08 + 0.84 * noise(2, j * 3.1)) * H, (16 + 14 * noise(j, 9)) * unit, pal.id === "blocks");
          }
          ctx.globalAlpha = fadeIn;
        }
      }

      // ── country names ──
      if (names.length) {
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const zoomed = view === "globe" ? cam.k * 0.8 : cam.k;
        for (const c of names) {
          const size = c.size * zoomed * pxPerRad;
          if (size < 90 * unit) continue;
          const q = P(c.lng, c.lat, 1);
          if (!q.visible || q.x < 0 || q.x > W || q.y < 0 || q.y > H) continue;
          const fs = clamp(size * 0.13, 17 * unit, 40 * unit);
          ctx.font = `600 ${fs}px ${font}`;
          ctx.globalAlpha = fadeIn * 0.85;
          haloText(ctx, c.name, q.x, q.y, overlayText, halo, fs * 0.24);
        }
        ctx.textAlign = "start";
        ctx.globalAlpha = fadeIn;
      }

      // ── route + traveller, in screen space so widths never change with zoom ──
      let km = 0;
      legs.forEach((leg, j) => {
        const into = j + 1;
        if (into > cam.i) return;
        const prog = into < cam.i ? 1 : cam.p;
        km += legKm[j] * prog;
        const end = prog * (leg.length - 1);
        const arch = three ? clamp(legKm[j] / 9000, 0.02, 1) * (view === "globe" ? 46 : 60) : 0;
        const at = (f: number) => {
          const a = Math.min(leg.length - 1, Math.floor(f)), b = Math.min(leg.length - 1, a + 1), u = f - a;
          const lift = arch * Math.sin((Math.PI * f) / (leg.length - 1));
          const p0 = P(leg[a][0], leg[a][1], lift);
          if (u < 1e-3 || a === b) return p0;
          const p1 = P(leg[b][0], leg[b][1], arch * Math.sin((Math.PI * b) / (leg.length - 1)));
          return { x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u, visible: p0.visible };
        };
        if (routeStyle !== "none") {
          ctx.lineCap = "round"; ctx.lineJoin = "round";
          ctx.beginPath();
          let pen: { x: number; y: number } | null = null;
          for (let q = 0; q <= Math.ceil(end); q++) {
            const s = at(Math.min(q, end));
            // lift the pen behind the globe and across the 180° meridian
            if (!s.visible || (pen && Math.abs(s.x - pen.x) > W * 0.6 * Math.max(1, cam.k))) { pen = null; if (!s.visible) continue; }
            if (pen) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
            pen = s;
          }
          if (routeStyle === "glow") {
            ctx.strokeStyle = pal.accent; ctx.globalAlpha = fadeIn * 0.25; ctx.lineWidth = 14 * unit; ctx.stroke();
            ctx.globalAlpha = fadeIn;
          } else {
            ctx.strokeStyle = halo; ctx.globalAlpha = fadeIn * 0.3; ctx.lineWidth = 9 * unit; ctx.stroke();
            ctx.globalAlpha = fadeIn;
          }
          if (routeStyle === "dashed") ctx.setLineDash([14 * unit, 12 * unit]);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = (routeStyle === "glow" ? 4 : 5) * unit;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const kind = shots[into].vehicle || vehicle;
        if (prog < 1 && prog > 0 && kind !== "none") {
          const h = at(end), b = at(Math.max(0, end - 1.5));
          if (h.visible) drawVehicle(ctx, kind, h.x, h.y, Math.atan2(h.y - b.y, h.x - b.x), 2.3 * unit, pal.accent, t);
        }
      });

      // ── extra places ──
      points.forEach((m, j) => {
        const pop = clamp((t - INTRO * 0.6 - j * 0.12) / 0.45, 0, 1);
        if (!pop) return;
        const q = P(m.lng, m.lat, 1);
        if (!q.visible || q.x < -60 || q.x > W + 60 || q.y < -60 || q.y > H + 60) return;
        const s = (0.7 + 0.35 * clamp(Math.log2(Math.max(1, cam.k)) / 2.5, 0, 1)) * 1.35 * unit * (1 + 0.35 * Math.sin(pop * Math.PI)) * easeOut(pop);
        const drop = drawMarker(ctx, m.icon || "pin", q.x, q.y, s, m.color ? m.color : pal.accent);
        if (m.label && (cam.k > 1.8 || points.length <= 8)) {
          const fs = 25 * unit;
          ctx.font = `600 ${fs}px ${font}`;
          ctx.textAlign = "center"; ctx.textBaseline = "top";
          haloText(ctx, m.label, q.x, q.y + drop, overlayText, halo, 7 * unit);
          ctx.textAlign = "start";
        }
      });

      // ── stop pins ──
      shots.slice(0, cam.i + 1).forEach((s, j) => {
        if (!(j < cam.i || cam.p >= 1)) return;
        const q = P(s.pin[0], s.pin[1], 1);
        if (!q.visible) return;
        const pulse = j === cam.i ? (t * 0.8) % 1 : 1;
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = fadeIn * (1 - pulse) * 0.8;
        ctx.lineWidth = 3 * unit;
        ctx.beginPath(); ctx.arc(q.x, q.y, (11 + pulse * 36) * unit, 0, 7); ctx.stroke();
        ctx.globalAlpha = fadeIn;
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(q.x, q.y, 12 * unit, 0, 7); ctx.fill();
        ctx.fillStyle = pal.accent;
        ctx.beginPath(); ctx.arc(q.x, q.y, 8 * unit, 0, 7); ctx.fill();
        const name = s.label.split(",")[0];
        if (pinLabels && name && !(j === cam.i && captionStyle === "pill")) {
          ctx.font = `600 ${26 * unit}px ${font}`;
          ctx.textBaseline = "middle";
          haloText(ctx, name, q.x + 22 * unit, q.y, overlayText, halo, 7 * unit);
        }
      });

      // ── year, event and key ──
      if (year !== null) {
        const pad = 64 * unit, shown = Math.floor(year);
        ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
        ctx.font = `800 ${150 * unit}px ${font}`;
        const base = H - pad - (progress ? 40 * unit : 0) - (portrait ? 200 * unit : 0);
        haloText(ctx, String(shown), W - pad, base, overlayText, halo, 16 * unit);
        ctx.textAlign = "start";
        const ev = histEvents ? eventAt(year, Math.max(2, 2.6 * yearsPerSecond)) : null;
        if (ev) {
          const a = easeOut(clamp((year - ev.year) / yearsPerSecond / 0.4, 0, 1));
          const fs = 34 * unit;
          ctx.font = `600 ${fs}px ${font}`;
          // wrap to the space left of the year
          const room = portrait ? W - pad * 2 : W - pad * 2 - 420 * unit, rows: string[] = [""];
          for (const w of `${ev.year}: ${ev.text}`.split(" ")) { const next = `${rows[rows.length - 1]} ${w}`.trim(); if (ctx.measureText(next).width > room) rows.push(w); else rows[rows.length - 1] = next; }
          const bottom = portrait ? base - 170 * unit : base;
          ctx.globalAlpha = fadeIn * a;
          rows.forEach((r, n) => haloText(ctx, r, pad, bottom - (rows.length - 1 - n) * fs * 1.3, overlayText, halo, 8 * unit));
          ctx.globalAlpha = fadeIn;
        }
        if (histLegend) {
          const count = new Map<PowerId, number>();
          powers.forEach((pw) => count.set(pw, (count.get(pw) ?? 0) + 1));
          const list = [...count].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, portrait ? 6 : 7);
          const fs = 23 * unit, top = (portrait ? 440 : 250) * unit;
          ctx.font = `600 ${fs}px ${font}`;
          ctx.textBaseline = "middle";
          list.forEach(([pw], n) => {
            const y = top + n * fs * 1.65;
            ctx.fillStyle = POWERS[pw].color;
            ctx.beginPath(); ctx.roundRect(pad, y - fs * 0.45, fs * 0.9, fs * 0.9, fs * 0.2); ctx.fill();
            haloText(ctx, POWERS[pw].name, pad + fs * 1.4, y, overlayText, halo, 6 * unit);
          });
        }
      }

      // ── theme dressing ──
      if (own) {
        if (pal.deco.includes("compass")) drawCompass(ctx, W - 150 * unit, 160 * unit, 88 * unit, pal.text, pal.accent, bearing);
        if (pal.deco.includes("scanlines")) {
          ctx.globalAlpha = 0.1; ctx.fillStyle = "#000";
          for (let y = 0; y < H; y += 6 * unit) ctx.fillRect(0, y, W, 2.5 * unit);
        }
        if (pal.deco.includes("frame")) {
          ctx.globalAlpha = 0.9; ctx.strokeStyle = pal.coast?.color ?? pal.border;
          ctx.lineWidth = 6 * unit; ctx.strokeRect(20 * unit, 20 * unit, W - 40 * unit, H - 40 * unit);
          ctx.lineWidth = 2 * unit; ctx.strokeRect(31 * unit, 31 * unit, W - 62 * unit, H - 62 * unit);
        }
      }
      ctx.globalAlpha = 1;
      if (vignette && bg) {
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, pal.isLight && own ? "rgba(0,0,0,.14)" : "rgba(0,0,0,.45)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      const m = 64 * unit;
      if (current && cam.p >= 1 && current.label && captionStyle !== "none") {
        const a = ease(clamp(cam.holdT * 3.5, 0, 1));
        const meta = `${String(cam.i + 1).padStart(2, "0")} / ${String(shots.length).padStart(2, "0")}${showDistance && cam.i > 0 ? `  ·  ${fmtKm(km)}` : ""}`;
        ctx.globalAlpha = a;
        ctx.textBaseline = "middle";
        const box = (x: number, y: number, w: number, h: number, r: number) => {
          ctx.fillStyle = pal.card;
          ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, h / 2)); ctx.fill();
          if (pal.cardBorder) { ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 4 * unit; ctx.stroke(); }
        };
        if (captionStyle === "big") {
          const pop = 1 + 0.18 * (1 - a);
          const lines = current.label.split(", ");
          ctx.textAlign = "center";
          lines.slice(0, 2).forEach((line, n) => {
            let size = (n ? 58 : 118) * unit * pop;
            ctx.font = `800 ${size}px ${font}`;
            const w = ctx.measureText(line).width;
            if (w > W * 0.88) { size *= (W * 0.88) / w; ctx.font = `800 ${size}px ${font}`; }
            const y = H * (portrait ? 0.7 : 0.77) + n * 92 * unit;
            haloText(ctx, line, W / 2, y, n ? pal.accent : "#ffffff", "rgba(0,0,0,.88)", size * 0.2);
          });
          ctx.textAlign = "start";
        } else if (captionStyle === "pill") {
          const size = 44 * unit;
          ctx.font = `600 ${size}px ${font}`;
          const tw = ctx.measureText(current.label).width;
          const padX = 30 * unit, h = size + 36 * unit;
          const bx = W / 2 - tw / 2 - padX, by = H / 2 + 44 * unit + (1 - a) * 20 * unit;
          box(bx, by, tw + padX * 2, h, pal.radius >= 14 ? h : pal.radius * unit);
          ctx.fillStyle = pal.cardText;
          ctx.fillText(current.label, bx + padX, by + h / 2 + 1);
        } else {
          const size = 52 * unit, metaSize = 24 * unit;
          ctx.font = `600 ${size}px ${font}`;
          const tw = ctx.measureText(current.label).width;
          ctx.font = `500 ${metaSize}px ${mono}`;
          const mw = ctx.measureText(meta).width;
          const padX = 32 * unit, padY = 26 * unit;
          const w = Math.max(tw, mw) + padX * 2 + 10 * unit, h = size + metaSize + padY * 2 + 12 * unit;
          const bx = m - (1 - a) * 40 * unit, by = H - m - h - (progress ? 24 * unit : 0) - (portrait ? 220 * unit : 0);
          box(bx, by, w, h, pal.radius * unit);
          ctx.fillStyle = pal.accent;
          ctx.beginPath(); ctx.roundRect(bx + 16 * unit, by + padY, 6 * unit, h - padY * 2, 3 * unit); ctx.fill();
          ctx.fillStyle = pal.cardText;
          ctx.globalAlpha = a * 0.65;
          ctx.font = `500 ${metaSize}px ${mono}`;
          ctx.fillText(meta, bx + padX + 10 * unit, by + padY + metaSize / 2);
          ctx.globalAlpha = a;
          ctx.font = `600 ${size}px ${font}`;
          ctx.fillText(current.label, bx + padX + 10 * unit, by + padY + metaSize + 12 * unit + size / 2);
        }
        ctx.globalAlpha = 1;
      }

      if (title) {
        const a = easeOut(clamp((t - 0.2) / 0.6, 0, 1));
        ctx.globalAlpha = a;
        ctx.fillStyle = overlayText;
        ctx.textBaseline = "alphabetic";
        const top = portrait ? m + 140 * unit : m;
        const fit = (size: number, weight: number, text: string) => {
          ctx.font = `${weight} ${size}px ${font}`;
          const w = ctx.measureText(text).width, room = W - 2 * m;
          if (w > room) ctx.font = `${weight} ${(size * room) / w}px ${font}`;
        };
        fit((pal.font ? 74 : 60) * unit, 700, title);
        haloText(ctx, title, m, top + 56 * unit - (1 - a) * 12 * unit, overlayText, halo, (three || pal.lands || pal.biomes ? 9 : 0.01) * unit);
        if (subtitle) {
          ctx.globalAlpha = a * 0.85;
          fit(32 * unit, 500, subtitle);
          haloText(ctx, subtitle, m, top + 106 * unit, overlayText, halo, (three || pal.lands || pal.biomes ? 6 : 0.01) * unit);
        }
        ctx.globalAlpha = 1;
      }

      if (outro) {
        const start = duration - outroLen;
        const a = easeOut(clamp((t - start) / 0.5, 0, 1));
        if (a > 0) {
          ctx.globalAlpha = a * 0.82;
          ctx.fillStyle = three && own ? pal.sky[0] : bg ?? "rgba(0,0,0,.6)";
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = a;
          const size = (portrait ? 64 : 76) * unit;
          ctx.font = `700 ${size}px ${font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = overlayText;
          ctx.fillText(outro, W / 2, H / 2 - (1 - a) * 16 * unit, W - 128 * unit);
          ctx.fillStyle = pal.accent;
          ctx.beginPath(); ctx.roundRect(W / 2 - 48 * unit, H / 2 + size * 0.85, 96 * unit, 8 * unit, 4 * unit); ctx.fill();
          ctx.textAlign = "start";
          ctx.globalAlpha = 1;
        }
      }

      if (watermark) {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = overlayText;
        ctx.font = `500 ${26 * unit}px ${font}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(watermark, W - 64 * unit, H - 64 * unit * (progress ? 1.25 : 0.8) - (portrait ? 200 * unit : 0));
        ctx.textAlign = "start";
        ctx.globalAlpha = 1;
      }

      if (progress && (shots.length || year !== null)) {
        const y = H - m * 0.6, x0 = m, x1 = W - m;
        const p = clamp((t - INTRO) / body, 0, 1);
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = overlayText;
        ctx.beginPath(); ctx.roundRect(x0, y - 3 * unit, x1 - x0, 6 * unit, 3 * unit); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.accent;
        ctx.beginPath(); ctx.roundRect(x0, y - 3 * unit, Math.max(6 * unit, (x1 - x0) * p), 6 * unit, 3 * unit); ctx.fill();
        shots.forEach((_, j) => {
          const tx = x0 + ((x1 - x0) * (j * seg + flight)) / body;
          const done = j < cam.i || (j === cam.i && cam.p >= 1);
          ctx.fillStyle = done ? pal.accent : overlayText;
          ctx.globalAlpha = done ? 1 : 0.5;
          ctx.beginPath(); ctx.arc(tx, y, 7 * unit, 0, Math.PI * 2); ctx.fill();
        });
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [scene, flat, W, H, unit, portrait, seg, flight, hold, duration, outroLen, speed, loop, theme, accent, outro, watermark, pinLabels, background, routeStyle, vehicle, captionStyle, showDistance, progress, vignette, title, subtitle, view, tilt, orbit, points, highlights, countryNames, pxPerRad, globePx, body, histFrom, histTo, histEvents, histLegend]);

  useImperativeHandle(
    ref,
    () => ({
      duration: duration / speed,
      replay: () => { clock.current.start = performance.now(); clock.current.pausedT = 0; },
      seek: (sec: number) => {
        const t = clamp(sec, 0, duration);
        clock.current.pausedT = t;
        clock.current.start = performance.now() - (t * 1000) / speed;
      },
      snapshot: () =>
        new Promise<Blob>((resolve, reject) =>
          canvasRef.current!.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the canvas"))), "image/png"),
        ),
      locate: (clientX: number, clientY: number) => {
        const r = canvasRef.current!.getBoundingClientRect();
        return toMap.current?.(((clientX - r.left) / r.width) * W, ((clientY - r.top) / r.height) * H) ?? null;
      },
      record: async ({ format = "mp4" } = {}) => {
        // a 3D scene loads on demand: do not record the empty frames before it
        for (let i = 0; view !== "flat" && !gl.current && i < 100; i++) await new Promise((r) => setTimeout(r, 100));
        return new Promise<Blob>((resolve, reject) => {
          const canvas = canvasRef.current!;
          if (typeof MediaRecorder === "undefined" || !canvas.captureStream) return reject(new Error("This browser cannot record video"));
          const mp4 = ["video/mp4;codecs=avc1.640033", "video/mp4;codecs=avc1.4d0028", "video/mp4"];
          const webm = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
          const types = background === "transparent" ? webm : format === "mp4" ? [...mp4, ...webm] : [...webm, ...mp4];
          const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
          const rate = clamp(12e6 * ((W * H) / (1920 * 1080)) * (fps / 30), 6e6, 60e6);
          const rec = new MediaRecorder(canvas.captureStream(fps), { mimeType, videoBitsPerSecond: rate });
          const chunks: Blob[] = [];
          rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
          rec.onstop = () => resolve(new Blob(chunks, { type: mimeType ?? "video/webm" }));
          rec.onerror = () => reject(new Error("Recording failed"));
          clock.current = { start: performance.now(), once: true, onEnd: () => rec.stop(), paused: false, pausedT: 0 };
          rec.start(250);
        });
      },
    }),
    [duration, speed, fps, W, H, background, view],
  );

  return (
    <div ref={wrapRef} className={cx("mr-root mr-video", className)} style={{ aspectRatio: `${W} / ${H}`, ...style }}>
      <canvas ref={canvasRef} width={W} height={H} role="img" aria-label={title ?? "Animated map"} />
      {children}
    </div>
  );
});

/** The climate map laid out on the video's own projection, as a fill for the flat map. */
function biomeInFrame(projection: ReturnType<typeof geoEqualEarth>, W: number, H: number): CanvasPattern | null {
  const src = biomeMap().getContext("2d")!.getImageData(0, 0, biomeMap().width, biomeMap().height);
  const Q = 2; // one sample per 2 px is plenty under a soft texture
  const c = document.createElement("canvas");
  c.width = Math.ceil(W / Q);
  c.height = Math.ceil(H / Q);
  const g = c.getContext("2d")!;
  const img = g.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const ll = projection.invert?.([x * Q, y * Q]);
    if (!ll || Math.abs(ll[0]) > 181 || Math.abs(ll[1]) > 90) continue;
    const sx = clamp(Math.floor(((ll[0] + 180) / 360) * src.width), 0, src.width - 1), sy = clamp(Math.floor(((90 - ll[1]) / 180) * src.height), 0, src.height - 1);
    const a = (sy * src.width + sx) * 4, b = (y * c.width + x) * 4;
    for (let i = 0; i < 3; i++) img.data[b + i] = src.data[a + i];
    img.data[b + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const pat = g.createPattern(c, "repeat");
  pat?.setTransform(new DOMMatrix([Q, 0, 0, Q, 0, 0]));
  return pat;
}

let named: { name: string; lng: number; lat: number; size: number }[] | null = null;
/** Countries with a label position on their largest landmass and a rough width in radians. */
function namedCountries(list: ReturnType<typeof getWorld>["countries"]) {
  return (named ??= list
    .map((c) => {
      const polys = c.geometry.type === "Polygon" ? [c.geometry.coordinates] : c.geometry.coordinates;
      const areas = polys.map((p) => geoArea({ type: "Polygon", coordinates: p }));
      const best = areas.indexOf(Math.max(...areas));
      const [lng, lat] = geoCentroid({ type: "Polygon", coordinates: polys[best] });
      return { name: c.properties.name === "United States of America" ? "USA" : c.properties.name, lng, lat, size: Math.sqrt(areas[best]) };
    })
    .sort((a, b) => a.size - b.size));
}

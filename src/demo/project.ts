import { CITIES, LANDMARKS, MAP_THEMES, findCity, findLandmark, getCountryRegions } from "../lib";
import type { VideoAspect, VideoFormat, VideoHighlight, VideoMapProps, VideoPoint, VideoStop, VideoTheme, VideoView } from "../lib";

/* The Studio's document: what is saved, shared, embedded and turned into code. */

export type StopKind = "city" | "country" | "landmark" | "point";
export interface StopDraft { id: string; kind: StopKind; value: string; label: string; depth: number | null; vehicle: string }
export interface PlaceDraft { id: string; lat: number; lng: number; label: string; icon: string; color: string }
export interface HighlightDraft { id: string; country: string; color: string }

export interface Project {
  stops: StopDraft[];
  places: PlaceDraft[];
  highlights: HighlightDraft[];
  title: string; subtitle: string; outro: string; watermark: string;
  years: boolean; yearFrom: number; yearTo: number; yearSeconds: number; yearEvents: boolean; yearLegend: boolean;
  aspect: VideoAspect; resolution: number; fps: number; format: VideoFormat;
  view: VideoView; theme: VideoTheme; variant: "solid" | "dots" | "blocks"; accent: string;
  background: "theme" | "green" | "transparent";
  tilt: number; orbit: number; relief: number; blockSize: number;
  routeStyle: "glow" | "dashed" | "solid" | "none"; vehicle: string; captionStyle: "lower-third" | "pill" | "big" | "none";
  flight: number; hold: number; speed: number;
  progress: boolean; vignette: boolean; showDistance: boolean; pinLabels: boolean; countryNames: boolean; loop: boolean; guides: boolean;
}

let seq = 0;
export const uid = () => `s${Date.now().toString(36)}${(seq++).toString(36)}`;
const stop = (kind: StopKind) => (value: string, depth: number | null = null, extra: Partial<StopDraft> = {}): StopDraft => ({ id: uid(), kind, value, label: "", depth, vehicle: "", ...extra });
export const city = stop("city"), country = stop("country"), landmark = stop("landmark"), point = stop("point");
const mark = (name: string): PlaceDraft => { const l = findLandmark(name)!; return { id: uid(), lat: l.lat, lng: l.lng, label: l.name, icon: l.icon, color: "" }; };
const paint = (name: string, color = ""): HighlightDraft => ({ id: uid(), country: name, color });

export const COUNTRY_NAMES = getCountryRegions().map((r) => r.name).filter((n) => n !== "Antarctica").sort();
export const CITY_NAMES = CITIES.map((c) => c.name).sort();
export const LANDMARK_NAMES = LANDMARKS.map((l) => l.name).sort();
export const PALETTE = ["#ff4d5e", "#ff9f1c", "#ffd23e", "#2ec27e", "#22b8cf", "#4c6fff", "#a259ff", "#ff6bb5"];

export const THIS_YEAR = Math.max(2026, new Date().getFullYear());

const BASE: Project = {
  stops: [], places: [], highlights: [], title: "", subtitle: "", outro: "", watermark: "",
  years: false, yearFrom: 1926, yearTo: THIS_YEAR, yearSeconds: 25, yearEvents: true, yearLegend: true,
  aspect: "16:9", resolution: 1080, fps: 30, format: "mp4",
  view: "flat", theme: "midnight", variant: "solid", accent: "", background: "theme",
  tilt: 48, orbit: 0, relief: 1, blockSize: 3,
  routeStyle: "glow", vehicle: "plane", captionStyle: "lower-third", flight: 1.8, hold: 1.6, speed: 1,
  progress: true, vignette: true, showDistance: true, pinLabels: false, countryNames: false, loop: true, guides: false,
};

export const TEMPLATES: { id: string; name: string; note: string; /** Thumbnail in ./looks. */
  look: string; make: () => Project }[] = [
  { id: "blocks", name: "Block world trip", note: "Voxel 3D, tilted", look: "blocks", make: () => ({ ...BASE, theme: "blocks", variant: "blocks", view: "tilt", routeStyle: "dashed", captionStyle: "big", title: "Block world trip", subtitle: "Delhi to Paris", outro: "Where next?", orbit: 2, hold: 2, stops: [city("New Delhi", 5), city("Dubai", 5), landmark("Pyramids of Giza", 5), city("Paris", 6)] }) },
  { id: "trip", name: "Flight route", note: "Clean 2D, midnight", look: "midnight", make: () => ({ ...BASE, title: "Delhi to New York", subtitle: "Via London", outro: "Follow for part 2", stops: [city("New Delhi"), city("London"), city("New York")] }) },
  { id: "globe", name: "Around the globe", note: "3D globe, green terrain", look: "terrain", make: () => ({ ...BASE, theme: "terrain", view: "globe", tilt: 30, routeStyle: "solid", title: "Around the world", subtitle: "Six cities, five continents", outro: "Subscribe for the full trip", flight: 2.4, stops: [city("London", 3), city("Dubai", 3), city("Bangkok", 3), city("Sydney", 3), city("San Francisco", 3), city("Rio de Janeiro", 3)] }) },
  { id: "history", name: "100 years of borders", note: "Empires fade, countries appear", look: "history", make: () => ({ ...BASE, theme: "dark", title: "100 years in 30 seconds", subtitle: "Who governed each country", years: true, yearSeconds: 30, captionStyle: "none", routeStyle: "none", vehicle: "none", showDistance: false }) },
  { id: "cartoon", name: "Cartoon country hop", note: "Bold outlines, 3D", look: "cartoon", make: () => ({ ...BASE, theme: "cartoon", view: "tilt", tilt: 42, routeStyle: "dashed", captionStyle: "big", title: "Asia in 60 seconds", subtitle: "Five countries, one route", stops: [country("India"), country("Thailand"), country("Vietnam"), country("China"), country("Japan")] }) },
  { id: "india", name: "India road trip", note: "By car, train and ship", look: "sand", make: () => ({ ...BASE, theme: "sand", routeStyle: "dashed", vehicle: "car", title: "India in 10 days", subtitle: "Six stops, north to south", outro: "Full plan in the description", stops: [city("New Delhi", 7), landmark("Taj Mahal", 8), city("Jaipur", 8), city("Mumbai", 7, { vehicle: "train" }), city("Goa (Panaji)", 7, { vehicle: "ship" }), city("Kochi", 7, { vehicle: "ship" })] }) },
  { id: "treasure", name: "Treasure hunt", note: "Old parchment map", look: "treasure", make: () => ({ ...BASE, theme: "treasure", routeStyle: "dashed", vehicle: "ship", captionStyle: "pill", title: "The lost voyage", subtitle: "Lisbon to the Spice Islands", stops: [city("Lisbon", 5), city("Cape Town", 4), landmark("Hampi", 5), city("Jakarta", 4)] }) },
  { id: "landmarks", name: "Landmarks map", note: "Places with emoji markers", look: "landmarks", make: () => ({ ...BASE, theme: "atlas", title: "Places to see once", subtitle: "Save this list", routeStyle: "none", vehicle: "none", stops: [country("Italy", 6), country("Egypt", 5), country("India", 4)], places: ["Colosseum", "Eiffel Tower", "Acropolis", "Pyramids of Giza", "Petra", "Hagia Sophia", "Taj Mahal", "Hampi", "Golden Temple", "Mount Everest"].map(mark) }) },
  { id: "visited", name: "Countries I have visited", note: "Coloured countries, globe", look: "visited", make: () => ({ ...BASE, theme: "light", view: "globe", tilt: 20, title: "Countries I have visited", subtitle: "Eight so far", routeStyle: "none", vehicle: "none", captionStyle: "pill", showDistance: false, stops: [country("India", 2.4), country("France", 3), country("Brazil", 2.2)], highlights: ["India", "Nepal", "Thailand", "France", "Italy", "Spain", "Egypt", "Brazil"].map((n, i) => paint(n, PALETTE[i])) }) },
  { id: "neon", name: "Neon night flight", note: "Synthwave 3D", look: "neon", make: () => ({ ...BASE, theme: "neon", view: "tilt", tilt: 58, orbit: 3, title: "Night flight", subtitle: "Tokyo to Los Angeles", vehicle: "rocket", stops: [city("Seoul", 5), city("Tokyo", 6), city("Shanghai", 5), city("Bangkok", 5)] }) },
];

/* ── untrusted input: saved, pasted or shared projects ─────────── */

const oneOf = <T extends string | number>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const num = (v: unknown, min: number, max: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const text = (v: unknown, max = 120) => (typeof v === "string" ? v.slice(0, max) : "");
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : "");
const rows = (v: unknown, max: number): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max) : []);

/** Turn anything into a valid project: unknown fields dropped, bad values replaced. Throws without stops. */
export function normalizeProject(raw: unknown): Project {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (!Array.isArray(v.stops)) throw new Error("Not a Studio project");
  const theme = oneOf<VideoTheme>(v.theme as VideoTheme, ["auto", ...(Object.keys(MAP_THEMES) as Exclude<VideoTheme, "auto">[])], BASE.theme);
  return {
    stops: rows(v.stops, 40).map((s) => ({ id: uid(), kind: oneOf(s.kind, ["city", "country", "landmark", "point"] as const, "city"), value: text(s.value), label: text(s.label), depth: typeof s.depth === "number" ? num(s.depth, 1, 14, 4) : null, vehicle: text(s.vehicle, 12) })),
    places: rows(v.places, 200).map((s) => ({ id: uid(), lat: num(s.lat, -90, 90, 0), lng: num(s.lng, -180, 180, 0), label: text(s.label), icon: text(s.icon, 12) || "pin", color: hex(s.color) })),
    highlights: rows(v.highlights, 250).map((s) => ({ id: uid(), country: text(s.country), color: hex(s.color) })),
    title: text(v.title), subtitle: text(v.subtitle), outro: text(v.outro), watermark: text(v.watermark, 60),
    years: bool(v.years, false), yearFrom: Math.round(num(v.yearFrom, 1926, THIS_YEAR - 1, 1926)), yearTo: Math.round(num(v.yearTo, 1927, THIS_YEAR, THIS_YEAR)), yearSeconds: num(v.yearSeconds, 5, 120, 25), yearEvents: bool(v.yearEvents, true), yearLegend: bool(v.yearLegend, true),
    aspect: oneOf(v.aspect, ["16:9", "9:16", "1:1", "4:5"] as const, "16:9"),
    resolution: oneOf(v.resolution, [720, 1080, 1440, 2160] as const, 1080), fps: oneOf(v.fps, [30, 60] as const, 30), format: oneOf(v.format, ["mp4", "webm"] as const, "mp4"),
    view: oneOf(v.view, ["flat", "tilt", "globe"] as const, "flat"), theme, variant: oneOf(v.variant, ["solid", "dots", "blocks"] as const, "solid"), accent: hex(v.accent),
    background: oneOf(v.background, ["theme", "green", "transparent"] as const, "theme"),
    tilt: num(v.tilt, 0, 75, BASE.tilt), orbit: num(v.orbit, -20, 20, 0), relief: num(v.relief, 0.3, 4, 1), blockSize: num(v.blockSize, 2, 8, 3),
    routeStyle: oneOf(v.routeStyle, ["glow", "dashed", "solid", "none"] as const, "glow"), vehicle: text(v.vehicle, 12) || "plane",
    captionStyle: oneOf(v.captionStyle, ["lower-third", "pill", "big", "none"] as const, "lower-third"),
    flight: num(v.flight, 0.5, 8, 1.8), hold: num(v.hold, 0.3, 10, 1.6), speed: num(v.speed, 0.25, 4, 1),
    progress: bool(v.progress, true), vignette: bool(v.vignette, true), showDistance: bool(v.showDistance, true), pinLabels: bool(v.pinLabels, false),
    countryNames: bool(v.countryNames, false), loop: bool(v.loop, true), guides: bool(v.guides, false),
  };
}

/** Project ⇄ URL-safe text, for share links and embeds. */
export function encodeProject(p: Project): string {
  const slim = { ...p, stops: p.stops.map(({ id: _, ...s }) => s), places: p.places.map(({ id: _, ...s }) => s), highlights: p.highlights.map(({ id: _, ...s }) => s) };
  const bytes = new TextEncoder().encode(JSON.stringify(slim));
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decodeProject(s: string): Project {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return normalizeProject(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
}

/* ── project → map props ───────────────────────────────────────── */

/** "27.1751, 78.0421" → a position, or null. */
export function parsePoint(s: string): { lat: number; lng: number } | null {
  const m = s.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) > 90 || Math.abs(lng) > 180 ? null : { lat, lng };
}

const short = (c: string) => (c === "United States of America" ? "USA" : c === "United Kingdom" ? "UK" : c === "United Arab Emirates" ? "UAE" : c);

export function resolveStop(s: StopDraft): VideoStop | null {
  const extra = { ...(s.vehicle ? { vehicle: s.vehicle } : {}) };
  if (s.kind === "point") {
    const at = parsePoint(s.value);
    return at && { at, zoom: s.depth ?? 6, label: s.label || `${at.lat.toFixed(2)}°, ${at.lng.toFixed(2)}°`, ...extra };
  }
  if (s.kind === "country") {
    const name = COUNTRY_NAMES.find((n) => n.toLowerCase() === s.value.trim().toLowerCase());
    return name ? { country: name, ...(s.depth ? { zoom: s.depth } : {}), label: s.label || short(name), ...extra } : null;
  }
  const c = s.kind === "city" ? findCity(s.value) : findLandmark(s.value);
  return c ? { country: c.country, at: { lat: c.lat, lng: c.lng }, zoom: s.depth ?? 6, label: s.label || `${c.name}, ${short(c.country)}`, ...extra } : null;
}

export const toPoints = (list: PlaceDraft[]): VideoPoint[] => list.map((p) => ({ lat: p.lat, lng: p.lng, label: p.label || undefined, icon: p.icon, color: p.color || undefined }));
export const toHighlights = (list: HighlightDraft[]): VideoHighlight[] => list.map((h) => ({ country: h.country, color: h.color || undefined }));

/** Everything but stops, points and highlights, which callers memoise. */
export function toProps(p: Project): Omit<VideoMapProps, "stops"> {
  const { stops: _s, places: _p, highlights: _h, accent, title, subtitle, outro, watermark, guides: _g, format: _f, years, yearFrom, yearTo, yearSeconds, yearEvents, yearLegend, ...rest } = p;
  return { ...rest, ...(years ? { history: { from: Math.min(yearFrom, yearTo - 1), to: yearTo, seconds: yearSeconds, events: yearEvents, legend: yearLegend } } : {}), accent: accent || undefined, title: title || undefined, subtitle: subtitle || undefined, outro: outro || undefined, watermark: watermark || undefined };
}

/** "Name, lat, lng" per line → places. Lines that do not parse are counted, not guessed. */
export function parsePlaces(src: string): { places: PlaceDraft[]; skipped: number } {
  let skipped = 0;
  const places = src.split(/\n/).map((l) => l.trim()).filter(Boolean).flatMap((line) => {
    const m = line.match(/^(?:(.*?)[,\t]\s*)?(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
    const at = m && parsePoint(`${m[2]},${m[3]}`);
    const known = at ? null : findCity(line) ?? findLandmark(line);
    if (at) return [{ id: uid(), ...at, label: (m[1] ?? "").trim().slice(0, 120), icon: "pin", color: "" }];
    if (known) return [{ id: uid(), lat: known.lat, lng: known.lng, label: known.name, icon: "icon" in known ? (known.icon as string) : "pin", color: "" }];
    skipped++;
    return [];
  });
  return { places, skipped };
}

/** The project as a React snippet, leaving out anything at its default. */
export function toCode(p: Project): string {
  const D: Record<string, unknown> = { view: "flat", theme: "auto", background: "theme", aspect: "16:9", resolution: 1080, fps: 30, tilt: 48, orbit: 0, relief: 1, blockSize: 3, routeStyle: "dashed", vehicle: "plane", captionStyle: "lower-third", flight: 1.8, hold: 1.6, speed: 1, progress: true, vignette: true, showDistance: true, pinLabels: false, countryNames: false, loop: true };
  const flatOnly = p.view === "flat" ? ["tilt", "orbit", "relief"] : [];
  const props = Object.entries(toProps(p)).filter(([k, v]) => v !== undefined && v !== D[k] && !flatOnly.includes(k) && !(k === "blockSize" && p.variant !== "blocks"));
  const line = ([k, v]: [string, unknown]) => (typeof v === "string" ? `  ${k}=${/["\\\n{}]/.test(v) ? `{${JSON.stringify(v)}}` : `"${v}"`}` : v === true ? `  ${k}` : typeof v === "object" ? `  ${k}={${JSON.stringify(v)}}` : `  ${k}={${v}}`);
  const obj = (o: object) => `{ ${Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${k === "at" ? `{ lat: ${(v as { lat: number }).lat}, lng: ${(v as { lng: number }).lng} }` : JSON.stringify(v)}`).join(", ")} }`;
  const list = (name: string, items: object[]) => (items.length ? `\n  ${name}={[\n${items.map((o) => `    ${obj(o)},`).join("\n")}\n  ]}` : "");
  return `import { VideoMap } from "meridian-ui";\nimport "meridian-ui/styles.css";\n\n<VideoMap\n${props.map(line).join("\n")}${list("stops", p.stops.map(resolveStop).filter((s): s is VideoStop => !!s))}${list("points", toPoints(p.places))}${list("highlights", toHighlights(p.highlights))}\n/>`;
}

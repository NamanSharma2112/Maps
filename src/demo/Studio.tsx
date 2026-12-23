import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { HISTORY_NOTE, MAP_THEMES, VideoMap } from "../lib";
import type { LatLng, MapThemeId, VideoAspect, VideoMapHandle, VideoStop, VideoTheme, VideoView } from "../lib";
import { Segmented, Toggle, save, fmtTime } from "./ui";
import { Code } from "./Code";
import { lookImage } from "./looks";
import {
  CITY_NAMES, COUNTRY_NAMES, LANDMARK_NAMES, PALETTE, TEMPLATES, city, decodeProject, encodeProject, normalizeProject,
  THIS_YEAR, parsePlaces, point, resolveStop, toCode, toHighlights, toPoints, toProps, uid,
} from "./project";
import type { PlaceDraft, Project, StopDraft, StopKind } from "./project";

const STORE = "meridian-studio-v1";
function loadProject(): Project {
  try {
    const shared = location.hash.match(/^#p=(.+)$/);
    if (shared) return decodeProject(shared[1]);
  } catch { /* a broken link opens the saved project instead */ }
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) return normalizeProject(JSON.parse(raw));
  } catch { /* nothing usable saved */ }
  return TEMPLATES[0].make();
}

/* ── small pieces ───────────────────────────────────────────── */

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 16 16" aria-hidden="true" className="ico"><path d={d} /></svg>;
const I = {
  up: "M8 12.5v-9M4.5 7L8 3.5 11.5 7", down: "M8 3.5v9M4.5 9L8 12.5 11.5 9", copy: "M5.5 5.5h7v7h-7zM3.5 10.5v-7h7", x: "M4 4l8 8M12 4l-8 8", plus: "M8 3.5v9M3.5 8h9",
  play: "M5 3.2v9.6L12.6 8z", pause: "M5.5 3.5v9M10.5 3.5v9", replay: "M2.75 8a5.25 5.25 0 1 0 1.54-3.71M2.75 2.75v2.5h2.5",
  undo: "M6 3.5L2.5 7 6 10.5M3 7h6.5a3.25 3.25 0 0 1 0 6.5H7", redo: "M10 3.5L13.5 7 10 10.5M13 7H6.5a3.25 3.25 0 0 0 0 6.5H9",
  full: "M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10", film: "M3 4.5h7v7H3zM10 7l3.5-2v6L10 9", camera: "M2.5 4.5h11v8h-11zM5.5 4.5l1-2h3l1 2M8 10.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  target: "M8 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8 1.5V5M8 11v3.5M1.5 8H5M11 8h3.5", dice: "M3 3h10v10H3zM5.8 5.8h.01M10.2 5.8h.01M8 8h.01M5.8 10.2h.01M10.2 10.2h.01", grid: "M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z",
};

function Field({ label, htmlFor, children, aside }: { label: string; htmlFor?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="field">
      <div className="field__top">{htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}{aside}</div>
      {children}
    </div>
  );
}

const fill = (v: number, min: number, max: number) => ({ ["--fill" as string]: `${((v - min) / (max - min)) * 100}%` });

function Slider({ id, label, value, min, max, step, onChange, suffix }: { id: string; label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; suffix: string }) {
  return (
    <Field label={label} htmlFor={id}>
      <div className="slider">
        <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={fill(value, min, max)} />
        <output htmlFor={id}>{value}{suffix}</output>
      </div>
    </Field>
  );
}

function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div className="stabs" role="tablist" aria-label={label}>
      {items.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} className="stabs__btn" onClick={() => onChange(t.value)}>
          {t.label}{t.count ? <span>{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

const FORMATS: { value: VideoAspect; name: string; use: string }[] = [
  { value: "16:9", name: "Landscape", use: "YouTube" },
  { value: "9:16", name: "Vertical", use: "Reels, Shorts, TikTok" },
  { value: "1:1", name: "Square", use: "Feed post" },
  { value: "4:5", name: "Portrait", use: "Instagram feed" },
];
const VIEWS: { value: VideoView; label: string }[] = [{ value: "flat", label: "2D map" }, { value: "tilt", label: "3D map" }, { value: "globe", label: "3D globe" }];
const VEHICLES: [string, string][] = [["plane", "Plane"], ["car", "Car"], ["train", "Train"], ["ship", "Ship"], ["rocket", "Rocket"], ["dot", "Dot"], ["🚌", "🚌 Bus"], ["🏍️", "🏍️ Motorbike"], ["🚲", "🚲 Bicycle"], ["🚶", "🚶 Walking"], ["🎈", "🎈 Balloon"], ["🐫", "🐫 Camel"], ["none", "Hidden"]];
const ICONS: [string, string][] = [["pin", "Pin"], ["star", "Star"], ["heart", "Heart"], ["flag", "Flag"], ["dot", "Dot"], ["📍", "📍"], ["🏠", "🏠"], ["🍜", "🍜"], ["☕", "☕"], ["🏨", "🏨"], ["🏖️", "🏖️"], ["🏔️", "🏔️"], ["🛕", "🛕"], ["🕌", "🕌"], ["🏰", "🏰"], ["🎬", "🎬"], ["⚽", "⚽"], ["⚠️", "⚠️"], ["💎", "💎"], ["☠️", "☠️"]];
const THEME_IDS = ["blocks", "cartoon", "terrain", "treasure", "neon", "papercut", "candy", "atlas", "blueprint", "chalk", "midnight", "dark", "light", "sand"] as MapThemeId[];

type LeftTab = "route" | "places" | "countries" | "years";
type RightTab = "look" | "motion" | "text" | "export";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ── studio ─────────────────────────────────────────────────── */

export function Studio() {
  // project state with undo / redo; rapid edits (slider drags, typing) collapse into one step
  const [hist, setHist] = useState(() => ({ past: [] as Project[], present: loadProject(), future: [] as Project[] }));
  const p = hist.present;
  const lastEdit = useRef(0);
  const setP = useCallback((next: Project | ((x: Project) => Project)) => {
    const now = Date.now();
    const merge = now - lastEdit.current < 500;
    lastEdit.current = now;
    setHist((h) => ({ past: merge && h.past.length ? h.past : [...h.past.slice(-59), h.present], present: typeof next === "function" ? next(h.present) : next, future: [] }));
  }, []);
  const undo = useCallback(() => setHist((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h)), []);
  const redo = useCallback(() => setHist((h) => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h)), []);
  const patch = (x: Partial<Project>) => setP((v) => ({ ...v, ...x }));

  const [left, setLeft] = useState<LeftTab>("route");
  const [right, setRight] = useState<RightTab>("look");
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [status, setStatus] = useState("");
  const [recording, setRecording] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [paste, setPaste] = useState("");
  const [bulk, setBulk] = useState("");
  const [addCountry, setAddCountry] = useState("");
  const map = useRef<VideoMapHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const lastTick = useRef(0);
  const scrubbing = useRef<{ wasPlaying: boolean } | null>(null);
  const timeRef = useRef(0);
  timeRef.current = time;

  // a shared link becomes the working project; drop it from the address so edits are not confused with it
  useEffect(() => { if (/^#p=/.test(location.hash)) history.replaceState(null, "", "#creators"); }, []);
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* not saved; fine */ } }, [p]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === "Escape") setPlacing(false);
      if (dialog.current?.open || (el && (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable))) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Space" && el?.tagName !== "BUTTON") { e.preventDefault(); setPlaying((x) => !x); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const v = Math.max(0, timeRef.current + (e.key === "ArrowRight" ? 1 : -1));
        map.current?.seek(v);
        setTime(v);
      } else if (e.key === "r" || e.key === "R") { map.current?.replay(); setPlaying(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const startScrub = () => { if (!scrubbing.current) { scrubbing.current = { wasPlaying: playing }; setPlaying(false); } };
  const endScrub = () => { const s = scrubbing.current; scrubbing.current = null; if (s?.wasPlaying) setPlaying(true); };
  const seek = (v: number) => { map.current?.seek(v); setTime(v); };

  const resolved = useMemo(() => p.stops.map(resolveStop), [p.stops]);
  const stops = useMemo(() => resolved.filter((s): s is VideoStop => !!s), [resolved]);
  const points = useMemo(() => toPoints(p.places), [p.places]);
  const highlights = useMemo(() => toHighlights(p.highlights), [p.highlights]);
  const canPlay = stops.length > 0 || p.years;
  const marks = stops.map((_, i) => 0.8 + i * (p.flight + p.hold) + p.flight); // when the camera lands on each stop

  const updateStop = (id: string, x: Partial<StopDraft>) => setP((v) => ({ ...v, stops: v.stops.map((s) => (s.id === id ? { ...s, ...x } : s)) }));
  const updatePlace = (id: string, x: Partial<PlaceDraft>) => setP((v) => ({ ...v, places: v.places.map((s) => (s.id === id ? { ...s, ...x } : s)) }));
  const move = (i: number, d: -1 | 1) => {
    const next = [...p.stops];
    if (!next[i + d]) return;
    [next[i], next[i + d]] = [next[i + d], next[i]];
    patch({ stops: next });
  };
  const setTheme = (theme: VideoTheme) => patch({ theme, variant: (theme !== "auto" && MAP_THEMES[theme].variant) || (p.variant === "dots" ? "dots" : "solid") });
  const shuffle = () => {
    const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
    const theme = pick(THEME_IDS.filter((t) => t !== p.theme));
    patch({ theme, variant: MAP_THEMES[theme].variant ?? "solid", accent: "", view: pick(["flat", "tilt", "globe"] as const), tilt: pick([35, 48, 60]), orbit: pick([0, 0, 2, 4]), routeStyle: pick(["glow", "dashed", "solid"] as const), captionStyle: pick(["lower-third", "pill", "big"] as const) });
  };

  const place = (e: React.MouseEvent) => {
    if (!placing) return;
    const at: LatLng | null = map.current?.locate(e.clientX, e.clientY) ?? null;
    if (!at) { setStatus("That is off the map. Click land or sea."); return; }
    const lat = Number(at.lat.toFixed(4)), lng = Number(at.lng.toFixed(4));
    if (left === "route") patch({ stops: [...p.stops, point(`${lat}, ${lng}`)] });
    else { setLeft("places"); patch({ places: [...p.places, { id: uid(), lat, lng, label: "", icon: "pin", color: "" }] }); }
    setStatus(`Added ${lat}, ${lng}. Click again for another, or press Esc.`);
  };
  const togglePlacing = () => { setPlacing((x) => !x); setPlaying(false); setStatus(placing ? "" : "Click the map to add a point. Move the playhead to look somewhere else."); };

  /* ── export ── */
  const fileName = (aspect: string) => `${(p.title || "map").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "map"}-${aspect.replace(":", "x")}`;
  const recordOne = async (aspect: VideoAspect) => {
    const blob = await map.current!.record({ format: p.format });
    const ext = blob.type.includes("mp4") ? "mp4" : "webm";
    await save(blob, `${fileName(aspect)}.${ext}`);
    return { size: blob.size, ext };
  };
  const record = async (all = false) => {
    if (!map.current || recording) return;
    setRecording(true);
    setPlacing(false);
    setPlaying(true);
    const back = p.aspect;
    try {
      let last = { size: 0, ext: "" };
      for (const aspect of all ? FORMATS.map((f) => f.value) : [back]) {
        if (all) {
          setHist((h) => ({ ...h, present: { ...h.present, aspect } })); // not an edit: leave undo alone
          await wait(p.view === "flat" ? 700 : 2500);
        }
        setStatus(`Recording ${aspect}, ${fmtTime(map.current.duration)} at ${p.resolution}p. Keep this tab open and visible.`);
        last = await recordOne(aspect);
      }
      const swapped = p.format === "mp4" && last.ext === "webm" ? (p.background === "transparent" ? " Transparent video needs WebM." : " This browser cannot make MP4, so it is WebM. Chrome, Edge and Safari can.") : "";
      setStatus(`Saved ${all ? "four videos" : `${(last.size / 1e6).toFixed(1)} MB ${last.ext.toUpperCase()}`}.${swapped}`);
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      if (all) setHist((h) => ({ ...h, present: { ...h.present, aspect: back } }));
      setRecording(false);
    }
  };
  const frame = async () => {
    try {
      const blob = await map.current?.snapshot();
      if (blob) { await save(blob, `${fileName(p.aspect)}.png`); setStatus("Saved this frame as a PNG."); }
    } catch (e) { setStatus((e as Error).message); }
  };
  const copy = (value: string, done: string) => {
    const fail = () => setStatus("Copying is blocked here. Select the text and copy it by hand.");
    if (!navigator.clipboard) fail(); else navigator.clipboard.writeText(value).then(() => setStatus(done), fail);
  };
  const site = `${location.origin}${location.pathname}`;
  const [w, h] = p.aspect.split(":").map(Number);
  const embed = `<iframe src="${site}#embed=${encodeProject(p)}" title="${(p.title || "Map").replace(/[&"<>]/g, "")}" style="width:100%;aspect-ratio:${w}/${h};border:0" loading="lazy"></iframe>`;

  const theme = p.theme === "auto" ? null : MAP_THEMES[p.theme];
  const guides = useMemo(() => (p.guides ? <div className={`guides guides--${p.aspect.replace(":", "x")}`} aria-hidden="true"><span>Safe zone</span></div> : undefined), [p.guides, p.aspect]);

  return (
    <div className="studio dark">
      <datalist id="studio-countries">{COUNTRY_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
      <datalist id="studio-cities">{CITY_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
      <datalist id="studio-landmarks">{LANDMARK_NAMES.map((n) => <option key={n} value={n} />)}</datalist>

      <dialog ref={dialog} className="templates" aria-label="Templates" onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        <div className="templates__head"><h2>Start from a template</h2><button type="button" className="tool" onClick={() => dialog.current?.close()} aria-label="Close"><Icon d={I.x} /></button></div>
        <div className="templates__grid">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="template" onClick={() => { setP(t.make()); map.current?.replay(); setPlaying(true); setStatus(`Loaded “${t.name}”. Undo brings your last project back.`); dialog.current?.close(); }}>
              <img src={lookImage(t.look)} alt="" width={320} height={180} />
              <b>{t.name}</b><span>{t.note}</span>
            </button>
          ))}
        </div>
      </dialog>

      {/* ── top bar ── */}
      <header className="studio__bar">
        <div className="studio__brand"><span className="studio__logo" aria-hidden="true" /><b>Creator Studio</b></div>
        <button type="button" className="sbtn" onClick={() => dialog.current?.showModal()}><Icon d={I.grid} />Templates</button>
        <div className="studio__formats" role="radiogroup" aria-label="Frame">
          {FORMATS.map((f) => (
            <button key={f.value} type="button" role="radio" aria-checked={p.aspect === f.value} className="fmt" disabled={recording} onClick={() => patch({ aspect: f.value })} title={`${f.name}: ${f.use}`}>
              <span className={`format__frame format__frame--${f.value.replace(":", "x")}`} />{f.value}
            </button>
          ))}
        </div>
        <div className="studio__history">
          <button type="button" className="tool tool--lg" onClick={undo} disabled={!hist.past.length} aria-label="Undo" title="Undo (Ctrl+Z)"><Icon d={I.undo} /></button>
          <button type="button" className="tool tool--lg" onClick={redo} disabled={!hist.future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Icon d={I.redo} /></button>
        </div>
        <div className="studio__actions">
          <button type="button" className="sbtn" onClick={frame} disabled={recording || !canPlay}><Icon d={I.camera} />Save PNG</button>
          <button type="button" className="sbtn sbtn--primary" onClick={() => record()} disabled={recording || !canPlay}>
            {recording ? <span className="rec-dot" aria-hidden="true" /> : <Icon d={I.film} />}{recording ? "Recording…" : "Export video"}
          </button>
        </div>
      </header>

      {/* ── left: what is on the map ── */}
      <aside className="studio__left" aria-label="Map content">
        <Tabs label="Map content" value={left} onChange={setLeft} items={[{ value: "route", label: "Route", count: p.stops.length }, { value: "places", label: "Places", count: p.places.length }, { value: "countries", label: "Countries", count: p.highlights.length }, { value: "years", label: "Years" }]} />
        <div className="studio__pane">
          {left === "route" && (
            <>
              <ol className="stops">
                {p.stops.map((s, i) => (
                  <li key={s.id} className={`stop${resolved[i] ? "" : " is-invalid"}`}>
                    <div className="stop__row">
                      <span className="stop__n">{i + 1}</span>
                      <select aria-label={`Stop ${i + 1} type`} value={s.kind} onChange={(e) => updateStop(s.id, { kind: e.target.value as StopKind, value: "" })}>
                        <option value="city">City</option><option value="country">Country</option><option value="landmark">Landmark</option><option value="point">Lat, lng</option>
                      </select>
                      <div className="stop__tools">
                        <button type="button" className="tool" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move stop ${i + 1} up`}><Icon d={I.up} /></button>
                        <button type="button" className="tool" onClick={() => move(i, 1)} disabled={i === p.stops.length - 1} aria-label={`Move stop ${i + 1} down`}><Icon d={I.down} /></button>
                        <button type="button" className="tool" onClick={() => patch({ stops: [...p.stops.slice(0, i + 1), { ...s, id: uid() }, ...p.stops.slice(i + 1)] })} aria-label={`Duplicate stop ${i + 1}`}><Icon d={I.copy} /></button>
                        <button type="button" className="tool" onClick={() => patch({ stops: p.stops.filter((x) => x.id !== s.id) })} disabled={p.stops.length <= 1 && !p.years} aria-label={`Remove stop ${i + 1}`}><Icon d={I.x} /></button>
                      </div>
                    </div>
                    <input
                      aria-label={`Stop ${i + 1} ${s.kind}`} value={s.value} onChange={(e) => updateStop(s.id, { value: e.target.value })}
                      list={s.kind === "point" ? undefined : `studio-${s.kind === "city" ? "cities" : s.kind === "country" ? "countries" : "landmarks"}`}
                      placeholder={s.kind === "point" ? "27.17, 78.04" : `Search a ${s.kind}…`}
                    />
                    {!resolved[i] && s.value && <p className="stop__err">{s.kind === "point" ? "Enter latitude, longitude, like 27.17, 78.04." : `Not in the list. Pick a ${s.kind}, or use Lat, lng.`}</p>}
                    <div className="stop__row">
                      <input aria-label={`Stop ${i + 1} caption`} value={s.label} placeholder={resolved[i]?.label ?? "Caption"} onChange={(e) => updateStop(s.id, { label: e.target.value })} />
                      {i > 0 && (
                        <select aria-label={`How to reach stop ${i + 1}`} value={s.vehicle} onChange={(e) => updateStop(s.id, { vehicle: e.target.value })}>
                          <option value="">By default</option>
                          {VEHICLES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                        </select>
                      )}
                    </div>
                    <label className="depth">
                      <span>Zoom</span>
                      <input type="range" min={1} max={14} step={0.5} value={s.depth ?? 6} style={fill(s.depth ?? 6, 1, 14)} onChange={(e) => updateStop(s.id, { depth: Number(e.target.value) })} aria-label={`Stop ${i + 1} zoom`} />
                      <button type="button" className={`depth__auto${s.depth === null ? " is-on" : ""}`} onClick={() => updateStop(s.id, { depth: null })} aria-pressed={s.depth === null}>{s.depth === null ? "Auto" : `${s.depth}×`}</button>
                    </label>
                  </li>
                ))}
              </ol>
              <div className="row-actions">
                <button type="button" className="btn btn--sm" onClick={() => patch({ stops: [...p.stops, city("")] })}><Icon d={I.plus} />Add stop</button>
                <button type="button" className="btn btn--sm" aria-pressed={placing} onClick={togglePlacing}><Icon d={I.target} />{placing ? "Done" : "Click on map"}</button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => patch({ stops: [...p.stops].reverse() })}>Reverse</button>
              </div>
            </>
          )}

          {left === "places" && (
            <>
              <p className="pane__hint">Extra markers that stay on the map: restaurants, filming spots, fan meetups.</p>
              <ul className="places">
                {p.places.map((m, i) => (
                  <li key={m.id} className="place">
                    <select aria-label={`Place ${i + 1} icon`} value={m.icon} onChange={(e) => updatePlace(m.id, { icon: e.target.value })}>
                      {!ICONS.some(([v]) => v === m.icon) && <option value={m.icon}>{m.icon}</option>}
                      {ICONS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                    </select>
                    <input aria-label={`Place ${i + 1} name`} value={m.label} placeholder={`${m.lat.toFixed(2)}, ${m.lng.toFixed(2)}`} onChange={(e) => updatePlace(m.id, { label: e.target.value })} />
                    <input type="color" aria-label={`Place ${i + 1} colour`} value={m.color || p.accent || theme?.accent || "#6366f1"} onChange={(e) => updatePlace(m.id, { color: e.target.value })} />
                    <button type="button" className="tool" onClick={() => patch({ places: p.places.filter((x) => x.id !== m.id) })} aria-label={`Remove place ${i + 1}`}><Icon d={I.x} /></button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn--sm" aria-pressed={placing} onClick={togglePlacing}><Icon d={I.target} />{placing ? "Done placing" : "Click on the map to add"}</button>
              <Field label="Or paste a list" htmlFor="studio-bulk">
                <textarea id="studio-bulk" rows={4} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"Best momos, 27.72, 85.32\nEiffel Tower\nTokyo"} />
              </Field>
              <div className="row-actions">
                <button type="button" className="btn btn--sm" disabled={!bulk.trim()} onClick={() => {
                  const { places, skipped } = parsePlaces(bulk);
                  patch({ places: [...p.places, ...places].slice(0, 200) });
                  setBulk("");
                  setStatus(`Added ${places.length} place${places.length === 1 ? "" : "s"}.${skipped ? ` ${skipped} line${skipped === 1 ? "" : "s"} not understood: use Name, lat, lng.` : ""}`);
                }}>Add list</button>
                {p.places.length > 0 && <button type="button" className="btn btn--sm btn--ghost" onClick={() => patch({ places: [] })}>Clear all</button>}
              </div>
            </>
          )}

          {left === "countries" && (
            <>
              <p className="pane__hint">Colour countries for the whole video: places you have been, team maps, comparisons.</p>
              <form className="add-country" onSubmit={(e) => {
                e.preventDefault();
                const name = COUNTRY_NAMES.find((n) => n.toLowerCase() === addCountry.trim().toLowerCase());
                if (!name) { setStatus("Pick a country from the list."); return; }
                if (!p.highlights.some((x) => x.country === name)) patch({ highlights: [...p.highlights, { id: uid(), country: name, color: PALETTE[p.highlights.length % PALETTE.length] }] });
                setAddCountry("");
              }}>
                <input list="studio-countries" value={addCountry} onChange={(e) => setAddCountry(e.target.value)} placeholder="Search a country…" aria-label="Country to colour" />
                <button type="submit" className="btn btn--sm">Add</button>
              </form>
              <ul className="places">
                {p.highlights.map((c) => (
                  <li key={c.id} className="place">
                    <input type="color" aria-label={`${c.country} colour`} value={c.color || theme?.accent || "#6366f1"} onChange={(e) => setP((v) => ({ ...v, highlights: v.highlights.map((x) => (x.id === c.id ? { ...x, color: e.target.value } : x)) }))} />
                    <span className="place__name">{c.country}</span>
                    <button type="button" className="tool" onClick={() => patch({ highlights: p.highlights.filter((x) => x.id !== c.id) })} aria-label={`Remove ${c.country}`}><Icon d={I.x} /></button>
                  </li>
                ))}
              </ul>
              <Toggle checked={p.countryNames} onChange={(v) => patch({ countryNames: v })}>Show country names on the map</Toggle>
            </>
          )}

          {left === "years" && (
            <>
              <Toggle checked={p.years} onChange={(v) => patch({ years: v })}>Run through the years</Toggle>
              <p className="pane__hint">Countries take the colour of whoever governed them, then flash when they become independent. {HISTORY_NOTE}</p>
              {p.years && (
                <>
                  <Slider id="studio-from" label="Start year" value={p.yearFrom} min={1926} max={THIS_YEAR - 1} step={1} onChange={(v) => patch({ yearFrom: v, yearTo: Math.max(v + 1, p.yearTo) })} suffix="" />
                  <Slider id="studio-to" label="End year" value={p.yearTo} min={1927} max={THIS_YEAR} step={1} onChange={(v) => patch({ yearTo: v, yearFrom: Math.min(v - 1, p.yearFrom) })} suffix="" />
                  <Slider id="studio-years" label="Length" value={p.yearSeconds} min={5} max={90} step={1} onChange={(v) => patch({ yearSeconds: v })} suffix=" s" />
                  <div className="toggles">
                    <Toggle checked={p.yearEvents} onChange={(v) => patch({ yearEvents: v })}>Event captions</Toggle>
                    <Toggle checked={p.yearLegend} onChange={(v) => patch({ yearLegend: v })}>Colour key</Toggle>
                  </div>
                  <p className="pane__hint">{p.stops.length ? "The camera still follows your route. Remove all stops to keep the whole world in view." : "No stops, so the whole world stays in view. Add stops in Route to move the camera."}</p>
                </>
              )}
            </>
          )}
        </div>
      </aside>

      {/* ── centre: canvas + timeline ── */}
      <section className="studio__center" aria-label="Preview">
        <div className={`studio__stage studio__stage--${p.aspect.replace(":", "x")}${p.background === "transparent" ? " is-checker" : ""}${placing ? " is-placing" : ""}`} ref={stageRef} onClick={place}>
          {canPlay ? (
            <VideoMap
              ref={map} {...toProps(p)} stops={stops} points={points} highlights={highlights} playing={playing}
              onFallback={() => setStatus("3D needs WebGL 2, which this browser does not have. Showing the 2D map.")}
              onProgress={(t, d) => {
                if (d !== duration) setDuration(d);
                if (scrubbing.current) return; // the scrubber owns the playhead while dragging
                const now = performance.now();
                if (now - lastTick.current > 50) { lastTick.current = now; setTime(t); }
              }}
            >{guides}</VideoMap>
          ) : <p className="studio__empty">Add a stop to start.</p>}
          <div className="viewbar" onClick={(e) => e.stopPropagation()}>
            <Segmented label="View" value={p.view} onChange={(v) => patch({ view: v })} options={VIEWS} />
          </div>
        </div>

        <div className="timeline">
          <div className="timeline__controls">
            <button type="button" className="tool tool--lg" onClick={() => setPlaying((x) => !x)} aria-label={playing ? "Pause" : "Play"} disabled={recording}><Icon d={playing ? I.pause : I.play} /></button>
            <button type="button" className="tool tool--lg" onClick={() => { map.current?.replay(); setPlaying(true); }} aria-label="Replay from start" disabled={recording}><Icon d={I.replay} /></button>
            <span className="timeline__time">{fmtTime(time / p.speed)} <span>/ {fmtTime(duration / p.speed)}</span></span>
          </div>
          <div className="timeline__track">
            <div className="timeline__marks" aria-hidden="true">
              {duration > 0 && marks.map((m, i) => (
                <button key={i} type="button" tabIndex={-1} className="timeline__mark" title={stops[i].label} style={{ left: `calc(9px + (100% - 18px) * ${m / duration})` }} onClick={() => seek(m)}>{i + 1}</button>
              ))}
            </div>
            <input
              className="scrub" type="range" min={0} max={duration || 1} step={0.01} value={Math.min(time, duration || 1)}
              onPointerDown={startScrub} onPointerUp={endScrub} onPointerCancel={endScrub} onBlur={() => scrubbing.current && endScrub()}
              onChange={(e) => seek(Number(e.target.value))}
              style={fill(duration ? Math.min(time, duration) : 0, 0, duration || 1)}
              aria-label="Playhead" aria-valuetext={`${fmtTime(time / p.speed)} of ${fmtTime(duration / p.speed)}`} disabled={recording}
            />
          </div>
          <button type="button" className="tool tool--lg" onClick={() => stageRef.current?.requestFullscreen?.().catch(() => setStatus("Full screen is not available here."))} aria-label="Full screen" title="Full screen"><Icon d={I.full} /></button>
        </div>
      </section>

      {/* ── right: how it looks ── */}
      <aside className="studio__right" aria-label="Properties">
        <Tabs label="Properties" value={right} onChange={setRight} items={[{ value: "look", label: "Look" }, { value: "motion", label: "Motion" }, { value: "text", label: "Text" }, { value: "export", label: "Export" }]} />
        <div className="studio__pane">
          {right === "look" && (
            <>
              <Field label="Theme" aside={<button type="button" className="link" onClick={shuffle}><Icon d={I.dice} />Surprise me</button>}>
                <div className="looks" role="radiogroup" aria-label="Theme">
                  {[...THEME_IDS, "auto" as const].map((t) => (
                    <button key={t} type="button" role="radio" aria-checked={p.theme === t} className="look" onClick={() => setTheme(t)}>
                      {t === "auto" ? <span className="look__site" /> : <img src={lookImage(t)} alt="" width={320} height={180} loading="lazy" />}
                      <span>{t === "auto" ? "Match site" : MAP_THEMES[t].name}</span>
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Land"><Segmented label="Land" value={p.variant} onChange={(v) => patch({ variant: v })} options={[{ value: "solid", label: "Smooth" }, { value: "blocks", label: "Blocks" }, { value: "dots", label: "Dots" }]} /></Field>
              {p.variant === "dots" && p.view !== "flat" && <p className="pane__hint">Dots are drawn on the 2D map. In 3D, land is smooth.</p>}
              {p.variant === "blocks" && <Slider id="studio-block" label="Block size" value={p.blockSize} min={2} max={8} step={0.5} onChange={(v) => patch({ blockSize: v })} suffix="" />}
              <Field label="Accent colour" htmlFor="studio-accent" aside={p.accent ? <button type="button" className="link" onClick={() => patch({ accent: "" })}>Reset</button> : <span className="muted">From theme</span>}>
                <input id="studio-accent" type="color" value={p.accent || theme?.accent || "#6366f1"} onChange={(e) => patch({ accent: e.target.value })} />
              </Field>
              <Field label="Background"><Segmented label="Background" value={p.background} onChange={(v) => patch({ background: v })} options={[{ value: "theme", label: "Theme" }, { value: "green", label: "Green" }, { value: "transparent", label: "Clear" }]} /></Field>
              <Field label="Route line"><Segmented label="Route line" value={p.routeStyle} onChange={(v) => patch({ routeStyle: v })} options={[{ value: "glow", label: "Glow" }, { value: "dashed", label: "Dashed" }, { value: "solid", label: "Solid" }, { value: "none", label: "Off" }]} /></Field>
              <Field label="Travel by" htmlFor="studio-vehicle">
                <select id="studio-vehicle" value={p.vehicle} onChange={(e) => patch({ vehicle: e.target.value })}>{VEHICLES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
              </Field>
              <Toggle checked={p.vignette} onChange={(v) => patch({ vignette: v })}>Darken the edges</Toggle>
            </>
          )}

          {right === "motion" && (
            <>
              {p.view === "flat" ? <p className="pane__hint">Switch to a 3D view for camera angle, turn and height.</p> : (
                <>
                  <Slider id="studio-tilt" label="Camera angle" value={p.tilt} min={0} max={75} step={1} onChange={(v) => patch({ tilt: v })} suffix="°" />
                  <Slider id="studio-orbit" label="Camera turn per second" value={p.orbit} min={-10} max={10} step={0.5} onChange={(v) => patch({ orbit: v })} suffix="°" />
                  <Slider id="studio-relief" label="Land height" value={p.relief} min={0.4} max={3} step={0.1} onChange={(v) => patch({ relief: v })} suffix="×" />
                </>
              )}
              <Slider id="studio-flight" label="Travel time between stops" value={p.flight} min={0.8} max={6} step={0.1} onChange={(v) => patch({ flight: v })} suffix=" s" />
              <Slider id="studio-hold" label="Pause at each stop" value={p.hold} min={0.6} max={6} step={0.1} onChange={(v) => patch({ hold: v })} suffix=" s" />
              <Slider id="studio-speed" label="Playback speed" value={p.speed} min={0.5} max={2} step={0.25} onChange={(v) => patch({ speed: v })} suffix="×" />
              <Toggle checked={p.loop} onChange={(v) => patch({ loop: v })}>Loop the preview</Toggle>
            </>
          )}

          {right === "text" && (
            <>
              <Field label="Title" htmlFor="studio-title"><input id="studio-title" value={p.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Shown from the start" /></Field>
              <Field label="Subtitle" htmlFor="studio-subtitle"><input id="studio-subtitle" value={p.subtitle} onChange={(e) => patch({ subtitle: e.target.value })} placeholder="Optional" /></Field>
              <Field label="End card" htmlFor="studio-outro"><input id="studio-outro" value={p.outro} onChange={(e) => patch({ outro: e.target.value })} placeholder="Subscribe for part 2" /></Field>
              <Field label="Watermark" htmlFor="studio-mark"><input id="studio-mark" value={p.watermark} onChange={(e) => patch({ watermark: e.target.value })} placeholder="@yourchannel" /></Field>
              <Field label="Stop captions"><Segmented label="Stop captions" value={p.captionStyle} onChange={(v) => patch({ captionStyle: v })} options={[{ value: "lower-third", label: "Card" }, { value: "big", label: "Big" }, { value: "pill", label: "Pill" }, { value: "none", label: "Off" }]} /></Field>
              <div className="toggles">
                <Toggle checked={p.showDistance} onChange={(v) => patch({ showDistance: v })}>Distance travelled</Toggle>
                <Toggle checked={p.pinLabels} onChange={(v) => patch({ pinLabels: v })}>Names beside pins</Toggle>
                <Toggle checked={p.progress} onChange={(v) => patch({ progress: v })}>Progress bar</Toggle>
                <Toggle checked={p.guides} onChange={(v) => patch({ guides: v })}>Safe zone guide (not exported)</Toggle>
              </div>
            </>
          )}

          {right === "export" && (
            <>
              <Field label="File"><Segmented label="File" value={p.format} onChange={(v) => patch({ format: v })} options={[{ value: "mp4", label: "MP4" }, { value: "webm", label: "WebM" }]} /></Field>
              <Field label="Resolution"><Segmented label="Resolution" value={String(p.resolution)} onChange={(v) => patch({ resolution: Number(v) })} options={[{ value: "720", label: "720p" }, { value: "1080", label: "1080p" }, { value: "1440", label: "2K" }, { value: "2160", label: "4K" }]} /></Field>
              <Field label="Frame rate"><Segmented label="Frame rate" value={String(p.fps)} onChange={(v) => patch({ fps: Number(v) })} options={[{ value: "30", label: "30 fps" }, { value: "60", label: "60 fps" }]} /></Field>
              <button type="button" className="sbtn sbtn--primary sbtn--wide" onClick={() => record()} disabled={recording || !canPlay}><Icon d={I.film} />{recording ? "Recording…" : `Export ${p.aspect} video`}</button>
              <button type="button" className="sbtn sbtn--wide" onClick={() => record(true)} disabled={recording || !canPlay}>Export all four sizes</button>
              <hr />
              <Field label="Put it on a website"><p className="pane__hint">Works in any site builder that takes HTML, such as WordPress, Webflow or Squarespace.</p></Field>
              <textarea readOnly rows={3} value={embed} aria-label="Embed code" onFocus={(e) => e.target.select()} />
              <div className="row-actions">
                <button type="button" className="btn btn--sm" onClick={() => copy(embed, "Embed code copied.")}>Copy embed code</button>
                <button type="button" className="btn btn--sm" onClick={() => copy(`${site}#p=${encodeProject(p)}`, "Link copied. Whoever opens it gets their own editable copy.")}>Copy share link</button>
                <button type="button" className="btn btn--sm" onClick={() => setShowCode(true)}>React code</button>
              </div>
              <hr />
              <Field label="Project file" htmlFor="studio-paste">
                <textarea id="studio-paste" rows={2} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Paste a copied project to load it" />
              </Field>
              <div className="row-actions">
                <button type="button" className="btn btn--sm" onClick={() => copy(JSON.stringify(p), "Project copied.")}>Copy project</button>
                <button type="button" className="btn btn--sm" disabled={!paste.trim()} onClick={() => {
                  try { setP(normalizeProject(JSON.parse(paste))); setPaste(""); setStatus("Project loaded."); } catch { setStatus("That is not a Studio project. Use “Copy project” to make one."); }
                }}>Load</button>
              </div>
            </>
          )}
        </div>
      </aside>

      {showCode && (
        <div className="studio__code">
          <button type="button" className="tool" onClick={() => setShowCode(false)} aria-label="Close code"><Icon d={I.x} /></button>
          <Code code={toCode(p)} />
        </div>
      )}

      <footer className="studio__status" aria-live="polite">
        <span>{status || "Saved automatically. Space plays, arrow keys step, Ctrl+Z undoes."}</span>
        <span className="studio__meta">{p.resolution}p, {p.fps} fps, {p.format.toUpperCase()}</span>
      </footer>
    </div>
  );
}

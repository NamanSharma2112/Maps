import { geoCentroid, geoEqualEarth, geoPath } from "d3-geo";
import { getWorld } from "../data/world";
import { rasterIndex } from "../utils/raster";
import { biomeAt, elevationAt } from "./terrain";
import type { Biome } from "./terrain";

/** Shared flat-map space: Equal Earth, 200 units per radian, centred on 0,0. */
export const CANON = 200;
export const canonProjection = () => geoEqualEarth().scale(CANON).translate([0, 0]).precision(0.4);

export interface BlockCell {
  /** Position in canonical map units. */
  x: number;
  y: number;
  lng: number;
  lat: number;
  /** Country id. */
  id: string;
  biome: Biome;
  elevation: number;
}

const cache = new Map<string, BlockCell[]>();
const PAD_X = 560, PAD_Y = 280;

let lookup: ((lng: number, lat: number) => number) | null = null;
/** Country index at a point, by one pixel read on a cached raster. */
function countryIndex(): (lng: number, lat: number) => number {
  if (lookup) return lookup;
  const S = 2; // raster pixels per canonical unit
  const proj = geoEqualEarth().scale(CANON * S).translate([PAD_X * S, PAD_Y * S]).precision(0.6);
  const path = geoPath(proj);
  const list = getWorld("low").countries;
  const r = rasterIndex(PAD_X * 2 * S, PAD_Y * 2 * S, list.map((c) => path(c)), list.map((c) => path.bounds(c)));
  lookup = (lng, lat) => {
    const p = proj([lng, lat]);
    return p && r ? r.at(p[0], p[1]) : -1;
  };
  return lookup;
}

/**
 * Land as square blocks. "flat" lays them on the Equal Earth map; "globe" in rows around the sphere.
 * `step` is the block size: canonical units when flat, degrees × 3 on the globe, so both look alike.
 */
export function blockGrid(shape: "flat" | "globe", step: number): BlockCell[] {
  const key = `${shape}-${step}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const at = countryIndex();
  const countries = getWorld("low").countries;
  const cells: BlockCell[] = [];
  const seen = new Set<string>();
  const proj = canonProjection();
  const push = (x: number, y: number, lng: number, lat: number, i: number) => {
    const elevation = elevationAt(lng, lat);
    seen.add(countries[i].id);
    cells.push({ x, y, lng, lat, id: countries[i].id, elevation, biome: biomeAt(lng, lat, elevation) });
  };
  if (shape === "flat") {
    for (let y = -PAD_Y + step / 2; y < PAD_Y; y += step) {
      for (let x = -PAD_X + step / 2; x < PAD_X; x += step) {
        const ll = proj.invert?.([x, y]);
        if (!ll || !Number.isFinite(ll[0]) || Math.abs(ll[0]) > 180 || Math.abs(ll[1]) > 89) continue;
        const i = at(ll[0], ll[1]);
        if (i >= 0) push(x, y, ll[0], ll[1], i);
      }
    }
  } else {
    const deg = step / 3;
    for (let lat = -88; lat <= 86; lat += deg) {
      const n = Math.max(4, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / deg));
      for (let j = 0; j < n; j++) {
        const lng = -180 + (360 * (j + 0.5)) / n;
        const i = at(lng, lat);
        if (i >= 0) push(0, 0, lng, lat, i);
      }
    }
  }
  // countries too small for the grid (Singapore, Malta…) still get one block
  countries.forEach((c, i) => {
    if (seen.has(c.id)) return;
    const [lng, lat] = geoCentroid(c);
    const p = proj([lng, lat]) ?? [0, 0];
    const snap = (v: number, pad: number) => Math.round((v + pad - step / 2) / step) * step - pad + step / 2;
    push(snap(p[0], PAD_X), snap(p[1], PAD_Y), lng, lat, i);
  });
  cache.set(key, cells);
  return cells;
}

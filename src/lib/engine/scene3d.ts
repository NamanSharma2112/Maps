import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { geoEquirectangular, geoPath } from "d3-geo";
import type { GeoProjection } from "d3-geo";
import type { MultiPolygon, Polygon } from "geojson";
import { countryColorIndex, getWorld } from "../data/world";
import type { Detail } from "../data/world";
import { CANON, blockGrid, canonProjection } from "./grid";
import type { BlockCell } from "./grid";
import { BIOME_COLORS, noise } from "./terrain";
import { biomeMap, blockGrain, seaTile } from "./textures";
import { mix } from "./themes";
import type { MapTheme } from "./themes";

export interface Camera3D {
  lng: number;
  lat: number;
  /** 1 shows the whole world; larger is closer. */
  k: number;
  /** Degrees away from straight down. */
  tilt: number;
  /** Degrees clockwise from north. */
  bearing: number;
}
/** Per-country state for one frame: tint towards a colour and lift. */
export interface CountryState { color: string; amount: number; rise: number }

export interface Scene3DOptions {
  shape: "flat" | "globe";
  variant: "solid" | "blocks";
  /** Theme with plain #rrggbb colours. */
  theme: MapTheme;
  width: number;
  height: number;
  /** Pixels per canonical unit at k = 1. */
  baseScale: number;
  /** Block edge in canonical units. */
  blockSize?: number;
  /** Height multiplier for land and mountains. */
  relief?: number;
  /** Draw sea and clouds. Off for keyed or transparent backgrounds. */
  sea?: boolean;
  shadows?: boolean;
  detail?: Detail;
}

export interface Projected { x: number; y: number; visible: boolean }

const FOV = 35;
const TAN = Math.tan((FOV * Math.PI) / 360);
const RAD = Math.PI / 180;
const LAND = 2.4; // land thickness, canonical units
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

type Ring = [number, number][];

/** Projected rings of a shape, already cut at the antimeridian by d3. */
function ringsOf(geometry: Polygon | MultiPolygon, projection: GeoProjection): Ring[][] {
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const out: Ring[][] = [];
  for (const coordinates of polys) {
    const rings: Ring[] = [];
    let cur: Ring = [];
    const sink = {
      beginPath() {}, arc() {},
      moveTo(x: number, y: number) { cur = [[x, y]]; },
      lineTo(x: number, y: number) { const l = cur[cur.length - 1]; if (Math.abs(l[0] - x) + Math.abs(l[1] - y) > 1e-7) cur.push([x, y]); },
      closePath() {
        const a = cur[0], b = cur[cur.length - 1];
        if (cur.length > 1 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-7) cur.pop();
        if (cur.length > 2) rings.push(cur);
      },
    };
    geoPath(projection, sink as never)({ type: "Polygon", coordinates });
    if (!rings.length) continue;
    // the largest ring sets the outer winding; rings wound the other way are holes
    const areas = rings.map((r) => THREE.ShapeUtils.area(r.map(([x, y]) => new THREE.Vector2(x, y))));
    const big = areas.reduce((m, a) => (Math.abs(a) > Math.abs(m) ? a : m), 0);
    const outers = rings.filter((_, i) => Math.sign(areas[i]) === Math.sign(big));
    const holes = rings.filter((_, i) => Math.sign(areas[i]) !== Math.sign(big));
    for (const o of outers) out.push(o === outers[0] ? [o, ...holes] : [o]);
  }
  return out;
}

interface CountryGeometry { id: string; geometry: THREE.BufferGeometry; lines: Float32Array }
const solidCache = new Map<string, CountryGeometry[]>();

/** Raised country shapes: a triangulated top and walls down to the sea. */
function solidCountries(shape: "flat" | "globe", detail: Detail): CountryGeometry[] {
  const key = `${shape}-${detail}`;
  const hit = solidCache.get(key);
  if (hit) return hit;
  const globe = shape === "globe";
  const proj = globe ? geoEquirectangular().scale(1).translate([0, 0]).precision(0) : canonProjection();
  const top = LAND / (globe ? CANON : 1);
  const place = (u: number, v: number, h: number): [number, number, number] => {
    if (!globe) return [u, h, v];
    const r = 1 + h, c = Math.cos(-v);
    return [r * c * Math.sin(u), r * Math.sin(-v), r * c * Math.cos(u)];
  };
  const result = getWorld(detail).countries.map((c) => {
    const pos: number[] = [], uv: number[] = [], line: number[] = [], side: number[] = [];
    const vertex = (u: number, v: number) => {
      pos.push(...place(u, v, top));
      const ll = globe ? [u / RAD, -v / RAD] : proj.invert?.([u, v]) ?? [0, 0];
      uv.push((ll[0] + 180) / 360, (ll[1] + 90) / 180);
    };
    const tri = (a: [number, number], b: [number, number], d: [number, number], depth = 0): void => {
      if (globe && depth < 6) {
        // follow the sphere: split any edge longer than 4°. The test looks at one edge at a time,
        // so neighbouring triangles always agree and no cracks open up.
        const long = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.07;
        const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const ab = long(a, b), bd = long(b, d), da = long(d, a);
        if (ab || bd || da) {
          const m1 = mid(a, b), m2 = mid(b, d), m3 = mid(d, a);
          if (ab && bd && da) { tri(a, m1, m3, depth + 1); tri(m1, b, m2, depth + 1); tri(m3, m2, d, depth + 1); tri(m1, m2, m3, depth + 1); }
          else if (ab && bd) { tri(m1, b, m2, depth + 1); tri(a, m1, m2, depth + 1); tri(a, m2, d, depth + 1); }
          else if (bd && da) { tri(m3, m2, d, depth + 1); tri(a, b, m2, depth + 1); tri(a, m2, m3, depth + 1); }
          else if (ab && da) { tri(a, m1, m3, depth + 1); tri(m1, b, d, depth + 1); tri(m1, d, m3, depth + 1); }
          else if (ab) { tri(a, m1, d, depth + 1); tri(m1, b, d, depth + 1); }
          else if (bd) { tri(a, b, m2, depth + 1); tri(a, m2, d, depth + 1); }
          else { tri(a, b, m3, depth + 1); tri(m3, b, d, depth + 1); }
          return;
        }
      }
      vertex(...a); vertex(...b); vertex(...d);
    };
    for (const poly of ringsOf(c.geometry, proj)) {
      const v2 = poly.map((r) => r.map(([x, y]) => new THREE.Vector2(x, y)));
      const flat = poly.flat();
      for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(v2[0], v2.slice(1))) {
        const a = flat[i], b = flat[j], d = flat[l];
        const cross = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        if (cross < 0) tri(a, b, d); else tri(a, d, b); // screen-y points down: this faces up / outwards
      }
      for (const ring of poly) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length];
          // skip the seam d3 adds along the 180° meridian
          if (globe && Math.abs(Math.abs(a[0]) - Math.PI) < 1e-6 && Math.abs(Math.abs(b[0]) - Math.PI) < 1e-6) continue;
          line.push(...place(a[0], a[1], top * 1.02), ...place(b[0], b[1], top * 1.02));
          const lo = globe ? -0.012 : 0;
          const p = place(a[0], a[1], top), q = place(b[0], b[1], top), r = place(a[0], a[1], lo), s = place(b[0], b[1], lo);
          side.push(...p, ...r, ...q, ...q, ...r, ...s);
        }
      }
    }
    const nTop = pos.length / 3;
    const all = new Float32Array(pos.length + side.length);
    all.set(pos);
    all.set(side, pos.length);
    const uvs = new Float32Array((all.length / 3) * 2);
    uvs.set(uv);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(all, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    if (globe) {
      const n = g.getAttribute("normal"), q = new THREE.Vector3();
      for (let i = 0; i < nTop; i++) { q.set(all[i * 3], all[i * 3 + 1], all[i * 3 + 2]).normalize(); n.setXYZ(i, q.x, q.y, q.z); }
    }
    g.addGroup(0, nTop, 0);
    g.addGroup(nTop, all.length / 3 - nTop, 1);
    return { id: c.id, geometry: g, lines: new Float32Array(line) };
  });
  solidCache.set(key, result);
  return result;
}

/** Can this browser draw the 3D views? */
export function supports3D(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}

export class Scene3D {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private o: Required<Scene3DOptions>;
  private proj = canonProjection();
  private solids = new Map<string, { mesh: THREE.Mesh; top: THREE.MeshLambertMaterial; side: THREE.MeshLambertMaterial; base: string }>();
  private blocks: { mesh: THREE.InstancedMesh; cells: BlockCell[]; byId: Map<string, number[]>; base: string[]; height: Float32Array } | null = null;
  private applied = new Map<string, string>();
  private clouds: THREE.Group | null = null;
  private junk: { dispose(): void }[] = [];
  private lineMat: LineMaterial | null = null;
  private seaTex: THREE.Texture | null = null;

  constructor(options: Scene3DOptions) {
    const o = (this.o = { blockSize: 3, relief: 1, sea: true, shadows: true, detail: "high", ...options } as Required<Scene3DOptions>);
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    this.canvas = this.renderer.domElement;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(o.width, o.height, false);
    this.renderer.setClearColor(0, 0);
    this.camera = new THREE.PerspectiveCamera(FOV, o.width / o.height, 0.1, 1000);
    const dim = o.theme.id === "neon" || o.theme.id === "midnight" || o.theme.id === "dark";
    this.scene.add(new THREE.HemisphereLight(0xffffff, dim ? 0x8888aa : 0xc9c4bb, dim ? 2.1 : 1.95));
    this.sun = new THREE.DirectionalLight(0xffffff, 1.7);
    this.scene.add(this.sun, this.sun.target);
    if (o.shadows && o.shape === "flat") {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.intensity = 0.55;
    }
    if (o.sea || o.shape === "globe") this.buildSea();
    if (o.variant === "blocks") this.buildBlocks(); else this.buildSolids();
    if (o.sea && o.theme.deco.includes("clouds")) this.buildClouds();
  }

  private keep<T extends { dispose(): void }>(x: T): T { this.junk.push(x); return x; }
  private texture(c: HTMLCanvasElement) {
    const t = this.keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }

  private buildSea() {
    const { theme, shape } = this.o;
    const tile = seaTile(theme);
    const mat = this.keep(new THREE.MeshLambertMaterial({ color: tile ? 0xffffff : theme.sea }));
    if (tile) {
      this.seaTex = mat.map = this.texture(tile);
      if (theme.id === "blocks") this.seaTex.magFilter = THREE.NearestFilter;
    }
    if (shape === "globe") {
      this.seaTex?.repeat.set(24, 12);
      this.scene.add(new THREE.Mesh(this.keep(new THREE.SphereGeometry(1, 128, 64)), mat));
      return;
    }
    const size = 9000;
    this.seaTex?.repeat.set(size / (theme.id === "blocks" ? this.o.blockSize * 8 : 60), size / (theme.id === "blocks" ? this.o.blockSize * 8 : 60));
    const plane = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(size, size)), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    this.scene.add(plane);
    this.scene.fog = new THREE.Fog(theme.sky[1], 1, 10000); // distances follow the camera
  }

  private baseColor(id: string) {
    const t = this.o.theme;
    return t.lands ? t.lands[countryColorIndex(id) % t.lands.length] : t.land;
  }

  private buildSolids() {
    const { theme, shape, relief } = this.o;
    const map = theme.biomes ? this.texture(biomeMap()) : null;
    const glow = theme.id === "neon";
    this.lineMat = this.keep(new LineMaterial({ color: new THREE.Color(theme.border).getHex(), linewidth: theme.borderWidth * (Math.min(this.o.width, this.o.height) / 1080) }));
    this.lineMat.resolution.set(this.o.width, this.o.height);
    for (const c of solidCountries(shape, this.o.detail)) {
      const base = map ? "#ffffff" : this.baseColor(c.id);
      const top = this.keep(new THREE.MeshLambertMaterial({ color: base, map }));
      const side = this.keep(new THREE.MeshLambertMaterial({ color: theme.lands && theme.id !== "papercut" ? mix(base, theme.side, 0.55) : theme.side, side: THREE.DoubleSide }));
      if (glow) { side.emissive.set(theme.side); side.emissiveIntensity = 0.7; }
      const mesh = new THREE.Mesh(c.geometry, [top, side]);
      if (shape === "flat") mesh.scale.y = relief;
      mesh.castShadow = mesh.receiveShadow = true;
      if (c.lines.length) {
        const lg = this.keep(new LineSegmentsGeometry());
        lg.setPositions(c.lines);
        mesh.add(new LineSegments2(lg, this.lineMat));
      }
      this.solids.set(c.id, { mesh, top, side, base });
      this.scene.add(mesh);
    }
  }

  private cellMatrix(c: BlockCell, h: number, m: THREE.Matrix4) {
    const s = this.o.blockSize;
    if (this.o.shape === "flat") return m.makeScale(s, h, s).setPosition(c.x, 0, c.y);
    const up = dirOf(c.lng, c.lat), east = new THREE.Vector3(Math.cos(c.lng * RAD), 0, -Math.sin(c.lng * RAD));
    const south = new THREE.Vector3().crossVectors(east, up);
    const deg = s / 3;
    const n = Math.max(4, Math.round((360 * Math.cos(c.lat * RAD)) / deg));
    const wide = (2 * Math.PI * Math.cos(c.lat * RAD)) / n, tall = deg * RAD;
    return m.makeBasis(east.multiplyScalar(wide), up.clone().multiplyScalar(h / CANON), south.multiplyScalar(tall)).setPosition(up);
  }

  private buildBlocks() {
    const { theme, shape, blockSize: s, relief } = this.o;
    const cells = blockGrid(shape, s);
    const box = this.keep(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    // faces: +x −x +y −y +z −z, four vertices each. Sides are darker so cubes read even in flat light
    const shade = [0.8, 0.72, 1, 0.5, 0.88, 0.66].flatMap((v) => Array(12).fill(v));
    box.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
    const grain = this.texture(blockGrain());
    grain.magFilter = THREE.NearestFilter;
    const mat = this.keep(new THREE.MeshLambertMaterial({ map: grain, vertexColors: true }));
    const mesh = this.keep(new THREE.InstancedMesh(box, mat, cells.length));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4(), col = new THREE.Color();
    const byId = new Map<string, number[]>();
    const height = new Float32Array(cells.length);
    const base = cells.map((c, i) => {
      height[i] = s * (0.6 + Math.round(c.elevation * 7) * 0.45) * relief;
      mesh.setMatrixAt(i, this.cellMatrix(c, height[i], m));
      const list = byId.get(c.id);
      if (list) list.push(i); else byId.set(c.id, [i]);
      const tone = theme.biomes ? BIOME_COLORS[c.biome] : this.baseColor(c.id);
      const b = mix(tone, noise(c.x * 1.3 + c.lng, c.y * 1.3 + c.lat) > 0.5 ? "#ffffff" : "#000000", 0.07 * noise(c.lng * 3, c.lat * 3));
      mesh.setColorAt(i, col.set(b));
      return b;
    });
    this.blocks = { mesh, cells, byId, base, height };
    this.scene.add(mesh);
    if (theme.biomes) this.buildTrees(cells, height, box);
  }

  private buildTrees(cells: BlockCell[], height: Float32Array, box: THREE.BufferGeometry) {
    const chance: Partial<Record<string, number>> = { jungle: 0.22, forest: 0.16, taiga: 0.14, grass: 0.03 };
    const spots = cells.map((c, i) => ({ c, i })).filter(({ c }) => noise(c.lng * 7.3 + 5, c.lat * 7.3) < (chance[c.biome] ?? 0) + 0.12 && (chance[c.biome] ?? 0) > 0);
    const mat = this.keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const mesh = this.keep(new THREE.InstancedMesh(box, mat, spots.length * 2));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4(), col = new THREE.Color(), s = this.o.blockSize;
    const put = (n: number, c: BlockCell, from: number, h: number, w: number, color: string) => {
      this.cellMatrix(c, h, m);
      const e = m.elements;
      for (const k of [0, 1, 2, 8, 9, 10]) e[k] *= w;
      const up = this.o.shape === "flat" ? new THREE.Vector3(0, from, 0) : dirOf(c.lng, c.lat).multiplyScalar(from / CANON);
      e[12] += up.x; e[13] += up.y; e[14] += up.z;
      mesh.setMatrixAt(n, m);
      mesh.setColorAt(n, col.set(color));
    };
    spots.forEach(({ c, i }, n) => {
      put(n * 2, c, height[i], s * 0.5, 0.18, "#6b4a2b");
      put(n * 2 + 1, c, height[i] + s * 0.4, s * (c.biome === "taiga" ? 0.85 : 0.6), 0.62, c.biome === "taiga" ? "#2f6b47" : c.biome === "jungle" ? "#2c8a2f" : "#3f8f33");
    });
    this.scene.add(mesh);
  }

  private buildClouds() {
    const blocky = this.o.theme.id === "blocks";
    const g = (this.clouds = new THREE.Group());
    const geo = this.keep(blocky ? new THREE.BoxGeometry(1, 1, 1) : new THREE.SphereGeometry(0.62, 18, 12));
    const mat = this.keep(new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, emissive: 0xffffff, emissiveIntensity: 0.25 }));
    for (let i = 0; i < 16; i++) {
      const puff = new THREE.Group();
      const size = 9 + 9 * noise(i, 4);
      for (let j = 0; j < 4; j++) {
        const b = new THREE.Mesh(geo, mat);
        b.scale.set(size * (1.7 - j * 0.3), size * (blocky ? 0.3 : 0.5), size * (0.9 - j * 0.1));
        b.position.set((j - 1.5) * size * 0.7, (j % 2) * size * 0.12, ((j * 7) % 3 - 1) * size * 0.4);
        puff.add(b);
      }
      if (this.o.shape === "flat") puff.position.set((noise(i * 5.1, 1) - 0.5) * 1100, 46 + 10 * noise(i, 9), (noise(2, i * 3.3) - 0.5) * 460);
      else {
        const d = dirOf(noise(i * 5.1, 1) * 360, (noise(2, i * 3.3) - 0.5) * 120);
        puff.position.copy(d).multiplyScalar(1.13);
        puff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        puff.scale.setScalar(1 / CANON);
      }
      g.add(puff);
    }
    this.scene.add(g);
  }

  /** Point the camera. Call before `project`, `locate` or `render`. */
  setCamera(c: Camera3D) {
    const { height, baseScale, shape, theme } = this.o;
    const b = c.bearing * RAD, tilt = Math.min(78, Math.max(0, c.tilt)) * RAD;
    const cam = this.camera;
    if (shape === "flat") {
      const dist = height / 2 / TAN / (baseScale * c.k);
      const p = this.proj([c.lng, c.lat]) ?? [0, 0];
      const target = new THREE.Vector3(p[0], 0, p[1]);
      cam.position.set(p[0] - Math.sin(b) * Math.sin(tilt) * dist, Math.cos(tilt) * dist, p[1] + Math.cos(b) * Math.sin(tilt) * dist);
      cam.up.set(Math.sin(b), 0, -Math.cos(b));
      cam.near = dist * 0.05;
      cam.far = dist * 14 + 200;
      cam.lookAt(target);
      const view = (this.o.height / baseScale / c.k) * Math.max(1, this.o.width / height);
      const fog = this.scene.fog as THREE.Fog | null;
      if (fog) { fog.near = dist * 1.7; fog.far = dist * 6; }
      this.sun.target.position.copy(target);
      this.sun.position.set(target.x - view * 0.7, view * 1.4, target.z - view * 0.5);
      if (this.sun.castShadow) {
        const s = this.sun.shadow.camera, r = view * 0.85;
        s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = view * 0.2; s.far = view * 3.4;
        s.updateProjectionMatrix();
        this.sun.shadow.normalBias = view * 0.0012;
      }
    } else {
      const dist = height / 2 / TAN / (baseScale * CANON * c.k);
      const P = dirOf(c.lng, c.lat);
      const east = new THREE.Vector3(Math.cos(c.lng * RAD), 0, -Math.sin(c.lng * RAD));
      const north = new THREE.Vector3().crossVectors(P, east);
      const ahead = north.multiplyScalar(Math.cos(b)).addScaledVector(east, Math.sin(b));
      const close = smooth((c.k - 1.1) / 3); // far away, frame the whole globe; close in, the point itself
      const t = tilt * close;
      cam.position.copy(P).addScaledVector(P, Math.cos(t) * dist).addScaledVector(ahead, -Math.sin(t) * dist);
      cam.up.copy(ahead);
      cam.near = dist * 0.03;
      cam.far = dist + 4;
      cam.lookAt(P.clone().multiplyScalar(close));
      this.sun.position.copy(cam.position).addScaledVector(ahead, 1.2).addScaledVector(east, -1.6);
      this.sun.target.position.set(0, 0, 0);
    }
    if (this.clouds) this.clouds.visible = c.k < 3.2;
    void theme;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Screen position of a point `lift` canonical units above the ground. */
  project(lng: number, lat: number, lift = 0): Projected {
    const v = new THREE.Vector3();
    let visible = true;
    if (this.o.shape === "flat") {
      const p = this.proj([lng, lat]) ?? [0, 0];
      v.set(p[0], LAND + lift, p[1]);
    } else {
      v.copy(dirOf(lng, lat)).multiplyScalar(1 + (LAND + lift) / CANON);
      // hidden when the line of sight passes through the globe
      const C = this.camera.position, d = v.clone().sub(C), len = d.length();
      d.divideScalar(len);
      const s = -C.dot(d);
      visible = s > len || C.lengthSq() - s * s > 0.998 || s < 0;
    }
    const inFront = v.clone().applyMatrix4(this.camera.matrixWorldInverse).z < 0;
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.o.width, y: ((1 - v.y) / 2) * this.o.height, visible: visible && inFront };
  }

  /** Map position under a pixel, or null for sky. */
  locate(x: number, y: number): { lng: number; lat: number } | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.o.width) * 2 - 1, 1 - (y / this.o.height) * 2), this.camera);
    const hit = new THREE.Vector3();
    if (this.o.shape === "flat") {
      if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -LAND), hit)) return null;
      const ll = this.proj.invert?.([hit.x, hit.z]);
      return ll && Math.abs(ll[0]) <= 180 && Math.abs(ll[1]) <= 90 ? { lng: ll[0], lat: ll[1] } : null;
    }
    if (!ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), hit)) return null;
    return { lng: Math.atan2(hit.x, hit.z) / RAD, lat: Math.asin(hit.y) / RAD };
  }

  /** The globe's disc on screen, for glows drawn behind it. */
  disc(): { x: number; y: number; r: number } | null {
    if (this.o.shape !== "globe") return null;
    const d = this.camera.position.length();
    const v = new THREE.Vector3().project(this.camera);
    return { x: ((v.x + 1) / 2) * this.o.width, y: ((1 - v.y) / 2) * this.o.height, r: this.o.height / 2 / TAN / Math.sqrt(Math.max(1e-4, d * d - 1)) };
  }

  /** Tint and lift countries. Anything not listed goes back to normal. */
  setCountries(states: Map<string, CountryState>) {
    const next = new Map<string, string>();
    states.forEach((s, id) => next.set(id, `${s.color}|${s.amount.toFixed(2)}|${s.rise.toFixed(2)}`));
    const dirty = new Set<string>();
    next.forEach((v, id) => { if (this.applied.get(id) !== v) dirty.add(id); });
    this.applied.forEach((_, id) => { if (!next.has(id)) dirty.add(id); });
    if (!dirty.size) return;
    this.applied = next;
    const col = new THREE.Color(), m = new THREE.Matrix4();
    for (const id of dirty) {
      const s = states.get(id) ?? { color: "#000000", amount: 0, rise: 0 };
      const solid = this.solids.get(id);
      if (solid) {
        // a biome texture multiplies the colour, so drop it once the tint takes over
        const map = this.o.theme.biomes && s.amount < 0.5 ? this.biomeTex(solid.top) : null;
        if (solid.top.map !== map) { solid.top.map = map; solid.top.needsUpdate = true; }
        solid.top.color.set(this.o.theme.biomes ? (map ? "#ffffff" : mix(this.o.theme.land, s.color, s.amount)) : mix(solid.base, s.color, s.amount));
        if (this.o.shape === "flat") solid.mesh.scale.y = this.o.relief * (1 + s.rise * 1.6);
        else solid.mesh.scale.setScalar(1 + s.rise * 0.014);
      }
      if (this.blocks) {
        for (const i of this.blocks.byId.get(id) ?? []) {
          this.blocks.mesh.setColorAt(i, col.set(mix(this.blocks.base[i], s.color, s.amount * 0.82)));
          this.blocks.mesh.setMatrixAt(i, this.cellMatrix(this.blocks.cells[i], this.blocks.height[i] * (1 + 0) + s.rise * this.o.blockSize * 0.8, m));
        }
      }
    }
    if (this.blocks) {
      this.blocks.mesh.instanceMatrix.needsUpdate = true;
      if (this.blocks.mesh.instanceColor) this.blocks.mesh.instanceColor.needsUpdate = true;
    }
  }
  private biome: THREE.Texture | null = null;
  private biomeTex(from: THREE.MeshLambertMaterial) { return (this.biome ??= from.map); }

  render(time = 0) {
    if (this.clouds) {
      if (this.o.shape === "globe") this.clouds.rotation.y = time * 0.02;
      else this.clouds.children.forEach((c, i) => { c.position.x = ((((noise(i * 5.1, 1) * 1100 + time * 5) % 1100) + 1100) % 1100) - 550; });
    }
    if (this.seaTex && (this.o.theme.id === "blocks" || this.o.theme.deco.includes("waves"))) this.seaTex.offset.set((time * 0.01) % 1, 0);
    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number, baseScale: number) {
    Object.assign(this.o, { width, height, baseScale });
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.lineMat?.resolution.set(width, height);
  }

  dispose() {
    this.junk.forEach((x) => x.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

function dirOf(lng: number, lat: number): THREE.Vector3 {
  const c = Math.cos(lat * RAD);
  return new THREE.Vector3(c * Math.sin(lng * RAD), Math.sin(lat * RAD), c * Math.cos(lng * RAD));
}

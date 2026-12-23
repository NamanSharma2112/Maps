import { describe, expect, it } from "vitest";
import { LANDMARKS, MAP_THEMES, POWERS, getCountryRegions, governedBy, powersIn } from "../lib";
import { historyNames } from "../lib/data/history";
import { countryColorIndex } from "../lib/data/world";
import { locate } from "../lib/data/regions";
import { TEMPLATES, decodeProject, encodeProject, normalizeProject, parsePlaces, resolveStop, toCode } from "./project";

const strip = (v: unknown) => JSON.parse(JSON.stringify(v, (k, x) => (k === "id" ? undefined : x)));
const idOf = (n: string) => getCountryRegions("low").find((c) => c.name === n)!.id;

describe("studio projects", () => {
  it.each(TEMPLATES.map((t) => [t.name, t] as const))("template %s has no broken stops and survives a share link", (_, t) => {
    const p = t.make();
    expect(p.stops.map(resolveStop)).not.toContain(null);
    expect(strip(decodeProject(encodeProject(p)))).toEqual(strip(p));
    expect(toCode(p)).toContain("<VideoMap");
  });
  it("keeps non-Latin text and emoji in links", () => {
    const p = { ...TEMPLATES[0].make(), title: "दिल्ली से पेरिस 🚀" };
    expect(decodeProject(encodeProject(p)).title).toBe(p.title);
  });
  it("cleans hostile or broken input", () => {
    const p = normalizeProject({ stops: [{ kind: "x", value: 5, depth: 999 }, null], theme: "constructor", accent: "red;}", tilt: 1e9, resolution: 99999, places: "no" });
    expect(p).toMatchObject({ theme: "midnight", accent: "", tilt: 75, resolution: 1080, places: [] });
    expect(p.stops).toHaveLength(1);
    expect(p.stops[0]).toMatchObject({ kind: "city", value: "", depth: 14 });
    expect(() => normalizeProject({})).toThrow();
  });
  it("upgrades projects saved by the old Studio", () => {
    const p = normalizeProject({ stops: [{ id: "a", kind: "city", value: "London", label: "", depth: null }], theme: "sand", vehicle: "plane", variant: "dots" });
    expect(p).toMatchObject({ theme: "sand", variant: "dots", view: "flat", places: [], years: false });
  });
  it("reads pasted places and counts what it cannot", () => {
    const { places, skipped } = parsePlaces("Best momos, 27.72, 85.32\nEiffel Tower\nTokyo\n-33.8, 151.2\nnowhere at all\nBad, 95, 10");
    expect(places.map((p) => p.label)).toEqual(["Best momos", "Eiffel Tower", "Tokyo", ""]);
    expect(skipped).toBe(2);
  });
});

describe("map data", () => {
  it("bordering countries get different colours", () => {
    for (const [a, b] of [["India", "Pakistan"], ["India", "China"], ["India", "Nepal"], ["France", "Germany"], ["Brazil", "Argentina"], ["United States of America", "Canada"]])
      expect(countryColorIndex(idOf(a)), `${a}/${b}`).not.toBe(countryColorIndex(idOf(b)));
  });
  it("landmarks sit in their country or just off its coast", () => {
    const c = getCountryRegions();
    // Everest is on the Nepal–China border itself
    expect(LANDMARKS.filter((l) => l.name !== "Mount Everest").filter((l) => { const i = locate(c, l.lng, l.lat); return i >= 0 && c[i].name !== l.country; }).map((l) => l.name)).toEqual([]);
  });
  it("themes only use #rrggbb where WebGL needs it", () => {
    for (const t of Object.values(MAP_THEMES)) for (const c of [t.sea, ...t.sky, t.land, ...(t.lands ?? []), t.side, t.border, t.accent]) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("history", () => {
  it("uses country names the map knows", () => {
    const names = new Set(getCountryRegions("low").map((r) => r.name));
    expect(historyNames().filter((n) => !names.has(n))).toEqual([]);
  });
  it.each([
    ["India", 1946, "uk"], ["India", 1947, null], ["Bangladesh", 1950, "pk"], ["Bangladesh", 1971, null], ["Algeria", 1961, "fr"], ["Ukraine", 1990, "su"], ["Ukraine", 1991, null],
    ["Estonia", 1930, null], ["Estonia", 1950, "su"], ["S. Sudan", 2010, "sd"], ["S. Sudan", 2011, null], ["Hong Kong", 1996, "uk"], ["Hong Kong", 2020, "cn"], ["Japan", 1930, null], ["Greenland", 2026, "dk"],
  ])("%s in %i → %s", (name, year, power) => expect(governedBy(idOf(name), year)).toBe(power));
  it("colours a power's home only while it holds another country", () => {
    expect(powersIn(1930).get(idOf("Belgium"))).toBe("be");
    expect(powersIn(1970).get(idOf("Belgium"))).toBeUndefined();
    expect(Object.keys(POWERS).length).toBeGreaterThan(20);
  });
});

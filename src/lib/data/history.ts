import { getWorld } from "./world";

/**
 * Who governed each present-day country, 1926 to today.
 *
 * Shapes are today's outlines, not period borders: Germany and Poland, for example, had different
 * edges before 1945. Wartime occupations, short transitions and divided states (Germany, Vietnam,
 * Yemen, Korea) are simplified. Countries not listed were self-governing throughout.
 */
export const HISTORY_START = 1926;
export const HISTORY_NOTE = "Today's outlines, coloured by who governed them. Period borders differed in places.";

export interface Power { name: string; color: string; /** Present-day country at its centre, if any. */ home?: string }
export const POWERS = {
  uk: { name: "British Empire", color: "#f2766b", home: "United Kingdom" },
  fr: { name: "France", color: "#3e63dd", home: "France" },
  su: { name: "Soviet Union", color: "#8f1d3f", home: "Russia" },
  pt: { name: "Portugal", color: "#2e9e5b", home: "Portugal" },
  it: { name: "Italy", color: "#7cb518", home: "Italy" },
  es: { name: "Spain", color: "#f5b700", home: "Spain" },
  be: { name: "Belgium", color: "#b87503", home: "Belgium" },
  nl: { name: "Netherlands", color: "#f76b15", home: "Netherlands" },
  jp: { name: "Japan", color: "#d6409f", home: "Japan" },
  us: { name: "United States", color: "#0091a8", home: "United States of America" },
  yu: { name: "Yugoslavia", color: "#8e4ec6" },
  sm: { name: "Serbia and Montenegro", color: "#8e4ec6" },
  cs: { name: "Czechoslovakia", color: "#12a594" },
  de: { name: "Germany", color: "#6b7280", home: "Germany" },
  dk: { name: "Denmark", color: "#a83f5b", home: "Denmark" },
  au: { name: "Australia", color: "#5a9e3d", home: "Australia" },
  nz: { name: "New Zealand", color: "#4a7c9e", home: "New Zealand" },
  za: { name: "South Africa", color: "#a18072", home: "South Africa" },
  pk: { name: "Pakistan", color: "#1d7a46", home: "Pakistan" },
  id: { name: "Indonesia", color: "#c2410c", home: "Indonesia" },
  et: { name: "Ethiopia", color: "#978365", home: "Ethiopia" },
  sd: { name: "Sudan", color: "#94a33a", home: "Sudan" },
  so: { name: "Somalia", color: "#5eb1ef", home: "Somalia" },
  my: { name: "Malaysia", color: "#c99700", home: "Malaysia" },
  cn: { name: "China", color: "#ce2c31", home: "China" },
  ro: { name: "Romania", color: "#7d66d9", home: "Romania" },
  rs: { name: "Serbia", color: "#8e4ec6", home: "Serbia" },
  uf: { name: "Britain and France", color: "#a144af" },
  un: { name: "UN administration", color: "#5b9bd5" },
} satisfies Record<string, Power>;
export type PowerId = keyof typeof POWERS;

// "uk 1947" = governed by Britain until 1947, its own country after. "-" is a self-governing spell.
// A last entry without a year still holds today.
const RAW: Record<string, string> = {
  // Africa
  Algeria: "fr 1962", Angola: "pt 1975", Benin: "fr 1960", Botswana: "uk 1966", "Burkina Faso": "fr 1960", Burundi: "be 1962", Cameroon: "fr 1960", "Central African Rep.": "fr 1960",
  Chad: "fr 1960", Congo: "fr 1960", "Côte d'Ivoire": "fr 1960", "Dem. Rep. Congo": "be 1960", Djibouti: "fr 1977", "Eq. Guinea": "es 1968", Eritrea: "it 1941 uk 1952 et 1993", eSwatini: "uk 1968",
  Ethiopia: "- 1936 it 1941", Gabon: "fr 1960", Gambia: "uk 1965", Ghana: "uk 1957", Guinea: "fr 1958", "Guinea-Bissau": "pt 1974", Kenya: "uk 1963", Lesotho: "uk 1966", Libya: "it 1943 uk 1951",
  Madagascar: "fr 1960", Malawi: "uk 1964", Mali: "fr 1960", Mauritania: "fr 1960", Morocco: "fr 1956", Mozambique: "pt 1975", Namibia: "za 1990", Niger: "fr 1960", Nigeria: "uk 1960", Rwanda: "be 1962",
  "S. Sudan": "uk 1956 sd 2011", Senegal: "fr 1960", "Sierra Leone": "uk 1961", Somalia: "it 1941 uk 1950 it 1960", Somaliland: "uk 1960 so", Sudan: "uk 1956", Tanzania: "uk 1961", Togo: "fr 1960", Tunisia: "fr 1956",
  Uganda: "uk 1962", "W. Sahara": "es 1976", Zambia: "uk 1964", Zimbabwe: "uk 1980", "Cabo Verde": "pt 1975", Comoros: "fr 1975", Mauritius: "uk 1968", Seychelles: "uk 1976", "São Tomé and Principe": "pt 1975", "Saint Helena": "uk",
  // Asia and the Middle East
  Armenia: "su 1991", Azerbaijan: "su 1991", Georgia: "su 1991", Kazakhstan: "su 1991", Kyrgyzstan: "su 1991", Tajikistan: "su 1991", Turkmenistan: "su 1991", Uzbekistan: "su 1991",
  Bahrain: "uk 1971", Bangladesh: "uk 1947 pk 1971", Brunei: "uk 1984", Cambodia: "fr 1953", Cyprus: "uk 1960", "N. Cyprus": "uk 1960", "Hong Kong": "uk 1997 cn", India: "uk 1947", Indonesia: "nl 1945", Iraq: "uk 1932",
  Israel: "uk 1948", Palestine: "uk 1948", Jordan: "uk 1946", Kuwait: "uk 1961", Laos: "fr 1953", Lebanon: "fr 1943", Macao: "pt 1999 cn", Malaysia: "uk 1957", Maldives: "uk 1965", Myanmar: "uk 1948",
  "North Korea": "jp 1945", "South Korea": "jp 1945", Pakistan: "uk 1947", Philippines: "us 1946", Qatar: "uk 1971", Singapore: "uk 1963 my 1965", "Sri Lanka": "uk 1948", Syria: "fr 1946", Taiwan: "jp 1945",
  "Timor-Leste": "pt 1975 id 1999 un 2002", "United Arab Emirates": "uk 1971", Vietnam: "fr 1954", "Br. Indian Ocean Ter.": "uk",
  // Europe
  Russia: "su 1991", Austria: "- 1938 de 1945", Belarus: "su 1991", Ukraine: "su 1991", Moldova: "ro 1940 su 1991", Estonia: "- 1940 su 1991", Latvia: "- 1940 su 1991", Lithuania: "- 1940 su 1990",
  "Bosnia and Herz.": "yu 1992", Croatia: "yu 1991", Slovenia: "yu 1991", Macedonia: "yu 1991", Serbia: "yu 2003 sm 2006", Montenegro: "yu 2003 sm 2006", Kosovo: "yu 2003 sm 2006 rs 2008",
  Czechia: "cs 1993", Slovakia: "cs 1993", Malta: "uk 1964", Vatican: "it 1929", Greenland: "dk", "Faeroe Is.": "dk", Jersey: "uk", Guernsey: "uk", "Isle of Man": "uk",
  // Americas
  "Antigua and Barb.": "uk 1981", Bahamas: "uk 1973", Barbados: "uk 1966", Belize: "uk 1981", Dominica: "uk 1978", Grenada: "uk 1974", Guyana: "uk 1966", Jamaica: "uk 1962", "St. Kitts and Nevis": "uk 1983",
  "Saint Lucia": "uk 1979", "St. Vin. and Gren.": "uk 1979", Suriname: "nl 1975", "Trinidad and Tobago": "uk 1962", "Puerto Rico": "us", "U.S. Virgin Is.": "us", Anguilla: "uk", Bermuda: "uk", "British Virgin Is.": "uk", "Cayman Is.": "uk",
  Montserrat: "uk", "Turks and Caicos Is.": "uk", "Falkland Is.": "uk", "S. Geo. and the Is.": "uk", Aruba: "nl", Curaçao: "nl", "Sint Maarten": "nl", "St-Martin": "fr", "St-Barthélemy": "fr", "St. Pierre and Miquelon": "fr",
  // Oceania
  Fiji: "uk 1970", Kiribati: "uk 1979", "Marshall Is.": "jp 1945 us 1986", Micronesia: "jp 1945 us 1986", Palau: "jp 1945 us 1994", "N. Mariana Is.": "jp 1945 us", Nauru: "au 1968", "Papua New Guinea": "au 1975", Samoa: "nz 1962",
  "Solomon Is.": "uk 1978", Tonga: "uk 1970", Vanuatu: "uf 1980", "Cook Is.": "nz", Niue: "nz", Guam: "us", "American Samoa": "us", "Pitcairn Is.": "uk", "Fr. Polynesia": "fr", "New Caledonia": "fr", "Wallis and Futuna Is.": "fr", "Norfolk Island": "au",
};

export interface HistoryEvent { year: number; text: string }
export const HISTORY_EVENTS: HistoryEvent[] = [
  { year: 1932, text: "Iraq becomes independent" }, { year: 1936, text: "Italy annexes Ethiopia" }, { year: 1940, text: "The Soviet Union annexes the Baltic states" },
  { year: 1945, text: "The Second World War ends" }, { year: 1947, text: "India and Pakistan become independent" }, { year: 1948, text: "Burma, Ceylon and Israel become independent" },
  { year: 1951, text: "Libya becomes independent" }, { year: 1954, text: "France leaves Vietnam" }, { year: 1957, text: "Ghana and Malaya become independent" },
  { year: 1960, text: "The Year of Africa: 17 countries become independent" }, { year: 1962, text: "Algeria becomes independent" }, { year: 1965, text: "Singapore leaves Malaysia" }, { year: 1968, text: "Mauritius and Eswatini become independent" },
  { year: 1971, text: "Bangladesh becomes independent" }, { year: 1975, text: "Angola and Mozambique become independent" }, { year: 1980, text: "Zimbabwe becomes independent" }, { year: 1990, text: "Namibia becomes independent" },
  { year: 1991, text: "The Soviet Union breaks up" }, { year: 1993, text: "Czechoslovakia splits, Eritrea becomes independent" }, { year: 2002, text: "Timor-Leste becomes independent" },
  { year: 2006, text: "Serbia and Montenegro separate" }, { year: 2011, text: "South Sudan becomes independent" },
];

interface Spell { until: number; power: PowerId | null }
let table: Map<string, Spell[]> | null = null;
function spells(): Map<string, Spell[]> {
  if (table) return table;
  const ids = new Map(getWorld("low").countries.map((c) => [c.properties.name, c.id]));
  table = new Map();
  for (const [name, src] of Object.entries(RAW)) {
    const parts = src.split(" "), list: Spell[] = [];
    for (let i = 0; i < parts.length; i += 2) list.push({ power: parts[i] === "-" ? null : (parts[i] as PowerId), until: Number(parts[i + 1] ?? Infinity) });
    const id = ids.get(name);
    if (id) table.set(id, list);
  }
  return table;
}
/** Names used by the dataset, for tests. */
export const historyNames = () => Object.keys(RAW);

/** Which power governed a country (by id) in a year; null when it governed itself. */
export function governedBy(id: string, year: number): PowerId | null {
  return spells().get(id)?.find((s) => year < s.until)?.power ?? null;
}

/** The last year up to `year` in which the country's status changed, or null. */
export function lastChange(id: string, year: number): number | null {
  const past = spells().get(id)?.filter((s) => s.until <= year);
  return past?.length ? past[past.length - 1].until : null;
}

/** Country id → power for one year, including each power's home country while it holds another. */
export function powersIn(year: number): Map<string, PowerId> {
  const out = new Map<string, PowerId>();
  for (const c of getWorld("low").countries) { const p = governedBy(c.id, year); if (p) out.set(c.id, p); }
  const active = new Set(out.values());
  for (const c of getWorld("low").countries) {
    if (out.has(c.id)) continue;
    for (const p of active) if ((POWERS[p] as Power).home === c.properties.name) out.set(c.id, p);
  }
  return out;
}

/** The latest event at or before `year`, if it is recent enough to still be on screen. */
export function eventAt(year: number, within = 3): HistoryEvent | null {
  const past = HISTORY_EVENTS.filter((e) => e.year <= year);
  const e = past[past.length - 1];
  return e && year - e.year < within ? e : null;
}

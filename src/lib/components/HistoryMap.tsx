import { useEffect, useMemo, useRef, useState } from "react";
import { HISTORY_NOTE, HISTORY_START, POWERS, eventAt, governedBy, lastChange, powersIn } from "../data/history";
import type { PowerId } from "../data/history";
import { cx } from "../utils/cx";
import { MapLegend } from "./MapLegend";
import { WorldMap } from "./WorldMap";
import type { WorldMapProps } from "./WorldMap";

export interface HistoryMapProps extends Omit<WorldMapProps, "data" | "regionColors" | "legend"> {
  /** First year. Default 1926. */
  from?: number;
  /** Last year. Default the current year. */
  to?: number;
  /** Year shown first. Default `from`. */
  defaultYear?: number;
  /** How long Play takes to cover the whole range. Default 25. */
  seconds?: number;
  onYearChange?: (year: number) => void;
}

/** A world map with a year slider: who governed each present-day country over the last century. */
export function HistoryMap({ from = HISTORY_START, to = new Date().getFullYear(), defaultYear = from, seconds = 25, onYearChange, className, ...map }: HistoryMapProps) {
  const [year, setYear] = useState(defaultYear);
  const [playing, setPlaying] = useState(false);
  const changed = useRef(onYearChange);
  changed.current = onYearChange;
  useEffect(() => { changed.current?.(year); }, [year]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setYear((y) => { if (y >= to) { setPlaying(false); return y; } return y + 1; }), (seconds * 1000) / Math.max(1, to - from));
    return () => clearInterval(id);
  }, [playing, from, to, seconds]);

  const { colors, legend } = useMemo(() => {
    const powers = powersIn(year), count = new Map<PowerId, number>();
    powers.forEach((p) => count.set(p, (count.get(p) ?? 0) + 1));
    return {
      colors: Object.fromEntries([...powers].map(([id, p]) => [id, POWERS[p].color])),
      legend: [...count].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([p]) => ({ label: POWERS[p].name, color: POWERS[p].color })),
    };
  }, [year]);
  const event = eventAt(year, 4);

  return (
    <div className={cx("mr-root mr-history", className)}>
      <WorldMap
        variant="solid" detail="low" aria-label={`World in ${year}, coloured by who governed each country`} {...map} regionColors={colors}
        renderTooltip={(r) => {
          const p = governedBy(r.id, year), since = lastChange(r.id, year);
          return (
            <>
              <div className="mr-tooltip__title">{r.name}</div>
              <div className="mr-tooltip__body">{p ? `${POWERS[p].name} in ${year}` : since ? `Self-governing since ${since}` : "Self-governing"}</div>
            </>
          );
        }}
      />
      <div className="mr-history__bar">
        <button type="button" className="mr-history__play" onClick={() => { if (!playing && year >= to) setYear(from); setPlaying((x) => !x); }}>{playing ? "Pause" : "Play"}</button>
        <input type="range" min={from} max={to} value={year} onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }} aria-label="Year" style={{ ["--fill" as string]: `${((year - from) / Math.max(1, to - from)) * 100}%` }} />
        <output className="mr-history__year">{year}</output>
      </div>
      <p className="mr-history__event">{event ? `${event.year}: ${event.text}` : HISTORY_NOTE}</p>
      <MapLegend items={[...legend, { label: "Self-governing", color: "var(--mr-land)" }]} />
    </div>
  );
}

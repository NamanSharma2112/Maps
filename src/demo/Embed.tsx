import { useMemo } from "react";
import { VideoMap } from "../lib";
import type { VideoStop } from "../lib";
import { resolveStop, toHighlights, toPoints, toProps } from "./project";
import type { Project } from "./project";

/** Just the map, filling an iframe: what the Studio's embed code points at. */
export function Embed({ project }: { project: Project }) {
  const data = useMemo(() => ({
    stops: project.stops.map(resolveStop).filter((s): s is VideoStop => !!s),
    points: toPoints(project.places),
    highlights: toHighlights(project.highlights),
  }), [project]);
  return (
    <div className={`embed embed--${project.aspect.replace(":", "x")}`}>
      <VideoMap {...toProps(project)} {...data} resolution={Math.min(project.resolution, 1080)} />
    </div>
  );
}

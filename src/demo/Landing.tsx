import { useState } from "react";
import type { ReactNode } from "react";
import { ContinentMap, CountryMap, DottedGlobe, HistoryMap, IndiaMap, MAP_THEMES, Map3D, VideoMap } from "../lib";
import type { MapThemeId, VideoStop, VideoView } from "../lib";
import { Ground, PixelIcon, Sky } from "./Blocks";
import { Code } from "./Code";
import { CITIES, HERO_POINTS, HUB_ARCS } from "./data";
import { lookImage } from "./looks";
import { InstallTabs, LazyMount, Segmented } from "./ui";

const TRIP: VideoStop[] = [
  { country: "India", at: CITIES.delhi, zoom: 4.5, label: "New Delhi" },
  { country: "United Arab Emirates", at: CITIES.dubai, zoom: 4.5, label: "Dubai", vehicle: "ship" },
  { country: "France", at: { lat: 48.8566, lng: 2.3522 }, zoom: 4.5, label: "Paris", vehicle: "plane" },
];
const THEMES = Object.keys(MAP_THEMES) as MapThemeId[];
const SPAIN_TRIPS = [{ from: "Madrid", to: "Barcelona" }];

function Tile({ size, title, children, text, href, action }: { size: string; title: string; text: string; children?: ReactNode; href?: string; action?: string }) {
  return (
    <article className={`tile tile--${size}`}>
      <div className="tile__copy">
        <h3>{title}</h3>
        <p>{text}</p>
        {href && <a className="tile__link" href={href}>{action}</a>}
      </div>
      {children}
    </article>
  );
}

const APP_CODE = `import { Map3D } from "meridian-ui";
import "meridian-ui/styles.css";

<Map3D
  theme="blocks"
  markers={[
    { lat: 28.61, lng: 77.21, label: "New Delhi", icon: "pin" },
    { lat: 35.68, lng: 139.65, label: "Tokyo", icon: "star" },
  ]}
  highlights={[{ country: "India", color: "#ff4d5e" }]}
  onCountryClick={(c) => console.log(c.name)}
/>`;

export function Landing() {
  const [theme, setTheme] = useState<MapThemeId>("blocks");
  const [view, setView] = useState<VideoView>("tilt");
  return (
    <div className="landing">
      <div className="landing__hero">
        <Sky />
        <section className="hero">
          <div className="hero__copy">
            <h1>Maps for videos and apps.</h1>
            <p className="hero__lead">
              Animate a route in 2D, 3D, on a globe or across a world of blocks, then export it for YouTube, Reels and TikTok.
              Building an app? The same maps are React components.
            </p>
            <div className="hero__actions">
              <a className="btn btn--primary" href="#creators">Open Creator Studio</a>
              <a className="btn" href="#components">Browse components</a>
            </div>
          </div>
          <div className="hero__globe">
            <Map3D theme="blocks" aspect={1.05} sky={false} controls={false} markers={HERO_POINTS} arcs={HUB_ARCS} initialView={{ lat: 22, lng: 70 }} aria-label="Turning globe made of blocks, with routes between cities" />
          </div>
        </section>
        <Ground />
      </div>

      <section className="band" aria-labelledby="makers-h">
        <div className="band__head">
          <h2 id="makers-h">Everything a map video needs</h2>
          <p>Try it here: change the view or the theme and the map follows.</p>
        </div>
        <div className="bento">
          <article className="tile tile--demo">
            <div className="tile__bar">
              <h3>{MAP_THEMES[theme].name}</h3>
              <Segmented label="View" value={view} onChange={setView} options={[{ value: "flat", label: "2D" }, { value: "tilt", label: "3D" }, { value: "globe", label: "Globe" }]} />
            </div>
            <p>New Delhi to Paris, by ship and then by plane. The preview is the video you export.</p>
            <LazyMount aspect={16 / 9}>
              <VideoMap stops={TRIP} theme={theme} view={view} resolution={720} captionStyle="big" showDistance={false} />
            </LazyMount>
          </article>
          <Tile size="themes" title="14 themes" text="Each one works in 2D, 3D and globe view.">
            <div className="swatches" role="radiogroup" aria-label="Theme">
              {THEMES.map((id) => (
                <button key={id} type="button" role="radio" aria-checked={theme === id} aria-label={MAP_THEMES[id].name} title={MAP_THEMES[id].name} onClick={() => setTheme(id)}>
                  <img src={lookImage(id)} alt="" width={320} height={180} loading="lazy" />
                </button>
              ))}
            </div>
          </Tile>
          <Tile size="frames" title="Every frame size" text="Export one, or all four at once, up to 4K.">
            <ul className="frames">
              {[["16:9", "YouTube"], ["9:16", "Reels"], ["1:1", "Feed"], ["4:5", "Portrait"]].map(([r, n]) => (
                <li key={r}><span className="frames__box" style={{ aspectRatio: r.replace(":", "/") }}>{r}</span>{n}</li>
              ))}
            </ul>
          </Tile>

          <Tile size="wide" title="100 years on one map" text="Drag the year to see who governed each country, on today's outlines." href="#history" action="See the component">
            <LazyMount aspect={2}><HistoryMap interactive={false} defaultYear={1950} /></LazyMount>
          </Tile>
          <Tile size="tall" title="India, drawn right" text="The official boundary, in every map and every theme." href="#india-map" action="See the India map">
            <LazyMount aspect={0.9}><IndiaMap interactive={false} neighbours={false} attribution={false} /></LazyMount>
          </Tile>

          <Tile size="third" title="Mark any place" text="Type a name, paste coordinates or click the map.">
            <ul className="slots">
              <li><span>🕌</span>Taj Mahal</li>
              <li><span>☕</span>Best cafe, 27.72, 85.32</li>
              <li><span>📍</span>Click on the map</li>
            </ul>
          </Tile>
          <Tile size="third" title="Travel your way" text="Pick a plane, car, train, ship, rocket or any emoji for each leg.">
            <ol className="legs"><li>Delhi</li><li><span>🚆</span>Jaipur</li><li><span>🐫</span>Jaisalmer</li></ol>
          </Tile>
          <Tile size="third" title="Put it on your site" text="Copy one line into WordPress, Webflow or any HTML page.">
            <pre className="snippet"><code>{'<iframe\n  src="…/#embed=…"\n  loading="lazy">'}</code></pre>
          </Tile>
        </div>
      </section>

      <section className="band" aria-labelledby="steps-h">
        <div className="band__head"><h2 id="steps-h">From idea to video in three steps</h2></div>
        <ol className="how">
          <li><PixelIcon name="pin" /><h3>1. Add your stops</h3><p>Cities, countries, landmarks or your own points, in the order you travel.</p></li>
          <li><PixelIcon name="palette" /><h3>2. Pick a look</h3><p>Choose a theme and a view, then set the title, speed and camera.</p></li>
          <li><PixelIcon name="film" /><h3>3. Export</h3><p>Save an MP4, WebM or PNG from your browser. No account needed.</p></li>
        </ol>
      </section>

      <section className="band" aria-labelledby="apps-h">
        <div className="band__head band__head--row">
          <div>
            <h2 id="apps-h">Building an app? Use the parts</h2>
            <p>The same maps are typed React components, with live previews and code to copy.</p>
          </div>
          <a className="btn" href="#components">Browse all components</a>
        </div>
        <div className="bento">
          <article className="tile tile--code">
            <div className="tile__copy"><h3>Install and drop in</h3></div>
            <InstallTabs />
            <Code code={APP_CODE} />
          </article>
          <Tile size="globe" title="Globes" text="Dotted, solid, wireframe, day and night, or 3D blocks." href="#globe" action="See globes">
            <LazyMount shape="globe" aspect={1}><DottedGlobe /></LazyMount>
          </Tile>
          <Tile size="half" title="Any country" text="Cities, trips and neighbours, by name." href="#country-map" action="See country maps">
            <LazyMount aspect={1.5}><CountryMap country="Spain" trips={SPAIN_TRIPS} neighbours={false} interactive={false} /></LazyMount>
          </Tile>
          <Tile size="half" title="Continents" text="Six presets, framed and ready for your data." href="#continent-map" action="See continent maps">
            <LazyMount aspect={1.5}><ContinentMap continent="africa" neighbours={false} interactive={false} /></LazyMount>
          </Tile>
        </div>
      </section>

      <div className="outro">
        <section className="outro__copy">
          <h2>Make your first map video</h2>
          <p>Free, in your browser. Start from a template and change what you like.</p>
          <a className="btn btn--primary" href="#creators">Open Creator Studio</a>
        </section>
        <Ground solid />
        <footer className="soil">
          <div className="soil__inner">
            <nav aria-label="Footer"><a href="#creators">Creator Studio</a><a href="#components">Components</a><a href="https://github.com/NamanSharma2112/Maps" target="_blank" rel="noreferrer">GitHub</a></nav>
            <p>Country shapes: Natural Earth (public domain). India on its official boundary; states from DataMeet, CC BY 4.0. Terrain is stylised.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}

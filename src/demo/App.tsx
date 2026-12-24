import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Landing } from "./Landing";

// the landing page loads on its own; the other two pages load when opened
const Components = lazy(() => import("./Components"));
const Studio = lazy(() => import("./Studio").then((m) => ({ default: m.Studio })));

const REPO = "https://github.com/NamanSharma2112/Maps";

type View = "home" | "components" | "creators";
const TITLES: Record<View, string> = { home: "Meridian UI", components: "Components · Meridian UI", creators: "Creator Studio · Meridian UI" };
/** #creators and #p=… are the Studio, no hash is home, and every other hash is a section of Components. */
function viewOf(): View {
  const h = location.hash.slice(1);
  if (h === "creators" || h.startsWith("p=")) return "creators";
  return h === "" || h === "top" ? "home" : "components";
}

/* ── theme ──────────────────────────────────────────────────── */

function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    try {
      const saved = localStorage.getItem("meridian-theme");
      if ((saved === "dark" || saved === "light") && !root.getAttribute("data-theme")) root.setAttribute("data-theme", saved);
    } catch { /* storage blocked */ }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const explicit = root.getAttribute("data-theme");
      const isDark = explicit ? explicit === "dark" : mq.matches;
      root.classList.toggle("dark", isDark);
      setDark(isDark);
    };
    sync();
    mq.addEventListener("change", sync);
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { mq.removeEventListener("change", sync); mo.disconnect(); };
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("meridian-theme", next); } catch { /* not remembered; fine */ }
  };
  return { dark, toggle };
}

export default function App() {
  const { dark, toggle } = useTheme();
  const [view, setView] = useState<View>(viewOf);
  useEffect(() => {
    const on = () => setView(viewOf());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const first = useRef(true);
  useEffect(() => {
    document.title = TITLES[view];
    if (first.current) { first.current = false; return; }
    if (view !== "components") window.scrollTo({ top: 0, behavior: "instant" }); // Components finds its own section
  }, [view]);

  return (
    <>
      <header className={`top top--${view}`}>
        <div className="top__inner">
          <a className="brand" href="#top" aria-label="Meridian UI home">
            <svg viewBox="0 0 20 20" aria-hidden="true" className="brand__mark">
              <circle cx="10" cy="10" r="8.25" />
              <ellipse cx="10" cy="10" rx="3.5" ry="8.25" />
              <path d="M1.75 10h16.5" />
            </svg>
            Meridian <span className="brand__ui">UI</span>
          </a>
          <nav className="top__nav" aria-label="Main">
            <a href="#creators" aria-current={view === "creators" ? "page" : undefined}>Creator Studio</a>
            <a href="#components" aria-current={view === "components" ? "page" : undefined}>Components</a>
            <a href={REPO} target="_blank" rel="noreferrer">GitHub</a>
          </nav>
          <button type="button" className="icon-btn" onClick={toggle} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
            {dark ? (
              <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" /><path d="M8 1.5v1.25M8 13.25v1.25M1.5 8h1.25M13.25 8h1.25M3.4 3.4l.9.9M11.7 11.7l.9.9M3.4 12.6l.9-.9M11.7 4.3l.9-.9" /></svg>
            ) : (
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.75 5.75 0 0 1 6.4 2.5a5.75 5.75 0 1 0 7.1 7.1z" /></svg>
            )}
          </button>
        </div>
      </header>

      <main id="top">
        <Suspense fallback={<div className="page-wait" role="status">Loading…</div>}>
          {view === "home" ? <Landing /> : view === "creators" ? <Studio /> : <Components />}
        </Suspense>
      </main>
    </>
  );
}

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { Embed } from "./Embed";
import { decodeProject } from "./project";
import "@fontsource/pixelify-sans/latin-600.css";
import "./demo.css";

/** `#embed=…` shows one map on its own, for iframes. */
function embedded() {
  const m = location.hash.match(/^#embed=(.+)$/);
  if (!m) return null;
  try {
    return <Embed project={decodeProject(m[1])} />;
  } catch {
    return <p className="embed__error">This map link is incomplete. Copy the embed code from the Studio again.</p>;
  }
}

createRoot(document.getElementById("root")!).render(<StrictMode>{embedded() ?? <App />}</StrictMode>);

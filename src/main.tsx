import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// Before index.css: the font faces and icon class cascade as the Google
// stylesheet they replace did, ahead of the app's own rules.
import "./fonts.css";
import "./index.css";
import "./workspace.css";
import "./improvements.css";
import { initLanguage } from "./lib/i18n";
import { initPwa } from "./lib/pwa";
import { applyTheme, getStoredTheme } from "./lib/theme";

// Apply the stored theme + language BEFORE React mounts so the first paint
// is already themed — no flash of the default palette.
applyTheme(getStoredTheme());
initLanguage();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Service worker + install-prompt capture. Guarded internally — no-ops in
// dev, in unsupported browsers, and inside StrictMode's second render.
initPwa();

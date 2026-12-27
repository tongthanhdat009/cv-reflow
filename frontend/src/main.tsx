import { LucideProvider } from "lucide-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/inter/wght-italic.css";
import "@fontsource/spectral/latin-500.css";
import "@fontsource/spectral/600.css";
import "@fontsource/spectral/600-italic.css";
import "./tailwind.css";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root.");

createRoot(root).render(
  <StrictMode>
    <LucideProvider size={18} strokeWidth={1.8} className="shrink-0">
      <App />
    </LucideProvider>
  </StrictMode>,
);

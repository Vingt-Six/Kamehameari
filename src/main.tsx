import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/line-seed-jp/400.css";
import "@fontsource/line-seed-jp/700.css";
import "@fontsource/line-seed-jp/800.css";
import "./style.css";
import { Racine } from "./Racine";
import { appliquerMode, lireMode } from "./mode";

appliquerMode(lireMode());
createRoot(document.getElementById("root")!).render(<StrictMode><Racine /></StrictMode>);

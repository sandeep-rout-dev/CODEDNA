import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource-variable/figtree";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import { createRoot } from "react-dom/client";
import { arrive } from "./account/account";
import { App } from "./App";
import "./app.css";

const said = __ACCOUNTS__ ? arrive() : null; // before anything reads the address
createRoot(document.getElementById("root")!).render(<App said={said} />);

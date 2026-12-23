/** The seven tools, in the order of their tabs. */
import type { ReactNode } from "react";

export type ToolId = "similarity" | "cross-language" | "batch" | "graph" | "tester" | "explain" | "templates";
export type Tool = { id: ToolId; path: string; label: string; short: string; blurb: string; icon: ReactNode;
  /** Its own colour, for its icon, tab and card: see tokens.css. */
  tint: "blue" | "violet" | "teal" | "pink" | "green" | "amber" | "coral" };

const svg = (d: ReactNode) => (
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);

export const TOOLS: Tool[] = [
  { id: "similarity", path: "/tools/similarity", tint: "blue", label: "Similarity Check", short: "Similarity",
    blurb: "Two programs, compared by how they are built.",
    icon: svg(<><rect x="3" y="4" width="7" height="16" rx="2" /><rect x="14" y="4" width="7" height="16" rx="2" /></>) },
  { id: "cross-language", path: "/tools/cross-language", tint: "violet", label: "Cross-Language Check", short: "Cross-Language",
    blurb: "Is this Python a translation of that C++?",
    icon: svg(<path d="M4 7h12l-3-3M20 17H8l3 3" />) },
  { id: "batch", path: "/tools/batch", tint: "teal", label: "Batch Check", short: "Batch",
    blurb: "A whole class at once, most unusual pairs first.",
    icon: svg(<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>) },
  { id: "graph", path: "/tools/graph", tint: "pink", label: "Copy Graph", short: "Copy Graph",
    blurb: "Groups of linked submissions, with their times.",
    icon: svg(<><circle cx="5" cy="12" r="2.5" /><circle cx="19" cy="5" r="2.5" /><circle cx="19" cy="19" r="2.5" /><path d="M7.2 11l9.6-4.8M7.2 13l9.6 4.8" /></>) },
  { id: "tester", path: "/tools/tester", tint: "green", label: "Code Tester", short: "Code Tester",
    blurb: "Run Python programs on your tests, in a sealed part of the browser.",
    icon: svg(<path d="M8 5l-5 7 5 7M16 5l5 7-5 7" />) },
  { id: "explain", path: "/tools/explain", tint: "amber", label: "Explain Match", short: "Explain",
    blurb: "Why two programs got their score, in plain words.",
    icon: svg(<path d="M4 5h16v11H9l-5 4z" />) },
  { id: "templates", path: "/tools/templates", tint: "coral", label: "Templates", short: "Templates",
    blurb: "Starter code you gave the class, left out of every comparison.",
    icon: svg(<><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /></>) },
];

export const toolAt = (path: string) => TOOLS.find((t) => path === t.path || path.startsWith(`${t.path}/`));

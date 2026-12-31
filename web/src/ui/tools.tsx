/** The tools, in the order of their tabs: seven for programs, two for writing. */
import type { ReactNode } from "react";

export type ToolId = "similarity" | "cross-language" | "batch" | "graph" | "tester" | "explain" | "templates" | "text" | "writing";
export type Group = "Code" | "Writing";
export type Tool = { id: ToolId; group: Group; path: string; label: string; short: string; blurb: string; icon: ReactNode;
  /** Its own colour, for its icon, tab and card: see tokens.css. */
  tint: "blue" | "violet" | "teal" | "pink" | "green" | "amber" | "coral" };

const svg = (d: ReactNode) => (
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);

export const TOOLS: Tool[] = [
  { id: "similarity", group: "Code", path: "/tools/similarity", tint: "blue", label: "Similarity Check", short: "Similarity",
    blurb: "Two programs, compared by how they are built.",
    icon: svg(<><rect x="3" y="4" width="7" height="16" rx="2" /><rect x="14" y="4" width="7" height="16" rx="2" /></>) },
  { id: "cross-language", group: "Code", path: "/tools/cross-language", tint: "violet", label: "Cross-Language Check", short: "Cross-Language",
    blurb: "Is this Python a translation of that C++?",
    icon: svg(<path d="M4 7h12l-3-3M20 17H8l3 3" />) },
  { id: "batch", group: "Code", path: "/tools/batch", tint: "teal", label: "Batch Check", short: "Batch",
    blurb: "A whole class at once, most unusual pairs first.",
    icon: svg(<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>) },
  { id: "graph", group: "Code", path: "/tools/graph", tint: "pink", label: "Copy Graph", short: "Copy Graph",
    blurb: "Groups of linked submissions, with their times.",
    icon: svg(<><circle cx="5" cy="12" r="2.5" /><circle cx="19" cy="5" r="2.5" /><circle cx="19" cy="19" r="2.5" /><path d="M7.2 11l9.6-4.8M7.2 13l9.6 4.8" /></>) },
  { id: "tester", group: "Code", path: "/tools/tester", tint: "green", label: "Code Tester", short: "Code Tester",
    blurb: "Run Python, JavaScript, TypeScript, C or C++ on your tests, in a sealed part of the browser.",
    icon: svg(<path d="M8 5l-5 7 5 7M16 5l5 7-5 7" />) },
  { id: "explain", group: "Code", path: "/tools/explain", tint: "amber", label: "Explain Match", short: "Explain",
    blurb: "Why two programs got their score, in plain words.",
    icon: svg(<path d="M4 5h16v11H9l-5 4z" />) },
  { id: "templates", group: "Code", path: "/tools/templates", tint: "coral", label: "Templates", short: "Templates",
    blurb: "Starter code you gave the class, left out of every comparison.",
    icon: svg(<><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /></>) },
  { id: "text", group: "Writing", path: "/tools/text", tint: "pink", label: "Text Similarity", short: "Text",
    blurb: "Two essays or reports, and the passages they share.",
    icon: svg(<path d="M4 5h7M4 9h7M4 13h5M13 11h7M13 15h7M13 19h5" />) },
  { id: "writing", group: "Writing", path: "/tools/writing", tint: "amber", label: "Writing Check", short: "Writing",
    blurb: "Spelling, grammar and how easy a text is to read.",
    icon: svg(<><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" /><path d="M14 20h6" /></>) },
];

/** The tabs of a tool's page: its own group, and Batch Check beside those for writing, because it takes essays too. */
export const tabsOf = (tool: Tool) => TOOLS.filter((t) => t.group === tool.group || (tool.group === "Writing" && t.id === "batch"));

export const toolAt = (path: string) => TOOLS.find((t) => path === t.path || path.startsWith(`${t.path}/`));

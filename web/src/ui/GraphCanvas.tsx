/** The Copy Graph's picture: Cytoscape draws the dots and links that graph.ts worked out. */
import cytoscape, { type Core, type StylesheetJson } from "cytoscape";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Dot, Edge } from "../tools/graph";
import { Fit, Minus } from "./classIcons";
import { Plus } from "./icons";

function look(arrows: boolean): StylesheetJson {
  const style = getComputedStyle(document.documentElement);
  const v = (name: string) => style.getPropertyValue(name).trim();
  return [
    { selector: "node", style: {
      width: 26, height: 26, "border-width": 2.5, label: "data(label)", color: v("--ink"),
      "font-family": "Inter, system-ui, sans-serif", "font-size": 13, "font-weight": 500, "text-valign": "bottom", "text-margin-y": 6,
      "text-outline-color": v("--mist"), "text-outline-width": 3 } },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ selector: `node[tint = ${i}]`, style: { "background-color": v(`--r${i}`), "border-color": v(`--c${i}`) } })),
    { selector: "edge", style: {
      width: "data(width)", "line-color": v("--edge"), "curve-style": "straight", opacity: 0.6, "target-arrow-color": v("--edge") } },
    { selector: "edge.over", style: { "line-color": v("--violet"), "target-arrow-color": v("--violet"), opacity: 1 } },
    ...(arrows ? [{ selector: "edge[?ordered]", style: { "target-arrow-shape": "triangle", "arrow-scale": 1.1 } }] : []),
    { selector: "edge:active, node:active", style: { "overlay-color": v("--violet"), "overlay-opacity": 0.2 } },
  ] as StylesheetJson;
}

const [SIDE, ABOVE, BELOW] = [55, 25, 45]; // room around a group for its names

/** On a phone the groups stand in narrower rows, so that the names stay large enough to read. */
function narrower(dots: Map<string, Dot>, row: number): Map<string, Dot> {
  const groups = new Map<number, Dot[]>();
  for (const d of dots.values()) groups.set(d.group, [...(groups.get(d.group) ?? []), d]);
  const placed = new Map<string, Dot>();
  let [left, top, tallest] = [0, 0, 0];
  for (const members of groups.values()) {
    const [xs, ys] = [members.map((d) => d.x), members.map((d) => d.y)];
    const [x, y] = [Math.min(...xs) - SIDE, Math.min(...ys) - ABOVE];
    const [width, height] = [Math.max(...xs) + SIDE - x, Math.max(...ys) + BELOW - y];
    if (left && left + width > row) [left, top, tallest] = [0, top + tallest, 0];
    for (const d of members) placed.set(d.name, { ...d, x: d.x - x + left, y: d.y - y + top });
    left += width;
    tallest = Math.max(tallest, height);
  }
  return placed;
}

export function GraphCanvas({ dots: wide, edges, arrows, label, onOpen }: {
  dots: Map<string, Dot>; edges: Edge[]; arrows: boolean; label: string; onOpen(index: number): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const graph = useRef<Core | null>(null);
  const open = useRef(onOpen);
  open.current = onOpen;
  const [over, setOver] = useState("");
  const dots = useMemo(() => (window.innerWidth < 640 ? narrower(wide, window.innerWidth) : wide), [wide]);

  useEffect(() => {
    const picture = cytoscape({
      container: host.current,
      elements: [
        ...[...dots.values()].map((d) => ({
          data: { id: d.name, tint: d.group % 6, label: d.name.length > 20 ? `${d.name.slice(0, 19)}…` : d.name }, position: { x: d.x, y: d.y } })),
        ...edges.map((e) => ({
          data: { id: `link ${e.index}`, source: e.source, target: e.target, ordered: e.ordered, index: e.index,
                  score: e.score, width: 1 + (e.score - 0.3) * 5 } })),
      ],
      layout: { name: "preset", fit: true, padding: 24 },
      style: look(arrows), minZoom: 0.15, maxZoom: 3, userZoomingEnabled: false, boxSelectionEnabled: false,
    });
    if (picture.zoom() > 1.4) picture.zoom(1.4).center();
    picture.on("tap", "edge", (event) => open.current(event.target.data("index")));
    picture.on("mouseover", "edge", (event) => {
      const d = event.target.addClass("over").data();
      setOver(`${d.source} and ${d.target}, score ${d.score.toFixed(2)}`);
      host.current!.style.cursor = "pointer";
    });
    picture.on("mouseout", "edge", (event) => {
      event.target.removeClass("over");
      setOver("");
      host.current!.style.cursor = "";
    });
    graph.current = picture;
    const watch = new MutationObserver(() => picture.style(look(arrows)));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      watch.disconnect();
      picture.destroy();
    };
  }, [dots, edges, arrows]);

  const zoom = (by: number) => {
    const g = graph.current!;
    g.zoom({ level: g.zoom() * by, renderedPosition: { x: g.width() / 2, y: g.height() / 2 } });
  };
  const across = (values: number[]) => Math.max(...values) - Math.min(...values) + 150; // with room for the names
  const shape = useMemo(() => {
    const all = [...dots.values()];
    return `${across(all.map((d) => d.x))} / ${across(all.map((d) => d.y))}`;
  }, [dots]);
  return (
    <div className="graph">
      <span id="__________cytoscape_stylesheet" hidden />{/* its style is in styles.css: a <style> element would be blocked */}
      <div ref={host} className="graph-box" role="img" aria-label={label} style={{ aspectRatio: shape }} />
      <div className="graph-tools">
        <span className="quiet grow" aria-hidden="true">{over || "Drag to move. Select a link to open its pair."}</span>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.3)}><Plus /></button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.3)}><Minus /></button>
        <button type="button" onClick={() => graph.current!.fit(undefined, 24)}><Fit size={16} />Fit</button>
      </div>
    </div>
  );
}

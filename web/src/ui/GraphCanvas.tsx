/** The Copy Graph's picture: Cytoscape draws the dots and links that graph.ts worked out. */
import cytoscape, { type Core, type StylesheetJson } from "cytoscape";
import { useEffect, useRef, useState } from "react";
import type { Dot, Edge } from "../tools/graph";

const COLOURS = ["--r0", "--r1", "--r2", "--r3", "--r4", "--r5"];

function look(arrows: boolean): StylesheetJson {
  const style = getComputedStyle(document.documentElement);
  const v = (name: string) => style.getPropertyValue(name).trim();
  return [
    { selector: "node", style: {
      width: 26, height: 26, "border-width": 2, "border-color": v("--brand"), label: "data(label)", color: v("--ink"),
      "font-family": "Inter, system-ui, sans-serif", "font-size": 13, "text-valign": "bottom", "text-margin-y": 6,
      "text-outline-color": v("--page"), "text-outline-width": 3 } },
    ...COLOURS.map((c, i) => ({ selector: `node[tint = ${i}]`, style: { "background-color": v(c) } })),
    { selector: "edge", style: {
      width: "data(width)", "line-color": v("--soft"), "curve-style": "straight", opacity: 0.75, "target-arrow-color": v("--soft") } },
    ...(arrows ? [{ selector: "edge[?ordered]", style: { "target-arrow-shape": "triangle", "arrow-scale": 1.1 } }] : []),
    { selector: "edge:active, node:active", style: { "overlay-color": v("--brand"), "overlay-opacity": 0.2 } },
  ] as StylesheetJson;
}

export function GraphCanvas({ dots, edges, arrows, label, onOpen }: {
  dots: Map<string, Dot>; edges: Edge[]; arrows: boolean; label: string; onOpen(index: number): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const graph = useRef<Core | null>(null);
  const open = useRef(onOpen);
  open.current = onOpen;
  const [over, setOver] = useState("");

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
      const d = event.target.data();
      setOver(`${d.source} and ${d.target}, score ${d.score.toFixed(2)}`);
      host.current!.style.cursor = "pointer";
    });
    picture.on("mouseout", "edge", () => {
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
  return (
    <div className="graph">
      <span id="__________cytoscape_stylesheet" hidden />{/* its style is in styles.css: a <style> element would be blocked */}
      <div ref={host} className="graph-box" role="img" aria-label={label} />
      <div className="graph-tools">
        <span className="quiet grow" aria-hidden="true">{over || "Drag to move. Select a link to open its pair."}</span>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.3)}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.3)}>−</button>
        <button type="button" onClick={() => graph.current!.fit(undefined, 24)}>Fit</button>
      </div>
    </div>
  );
}

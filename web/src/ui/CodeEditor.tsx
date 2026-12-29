/**
 * A code box on CodeMirror 6: plain text in and out, the engine's languages, and matched lines
 * marked in a tint, with a button per match so that matches can be chosen by keyboard.
 * Tab moves on, as everywhere else on the page: it never types a tab, so nobody gets stuck.
 * CodeMirror shows the text as text; nothing typed or pasted is ever run as HTML.
 *
 * The editor lives in a shadow root of its own: there CodeMirror styles itself with a
 * constructed stylesheet, which the site's security policy allows, instead of a <style> element,
 * which it blocks. So all of its look is in `frame` below, not in styles/.
 */
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, type Extension, RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useRef } from "react";
import type { Language } from "./detect";
import type { Lines } from "../engine/types";
import { useWritten } from "./written";

export type Mark = { id: number; lines: Lines[]; tint: number };

/** The colours of a language. Those of the newer ones come in a file of their own, once somebody uses one. */
const GRAMMARS: Record<Language, () => Extension | Promise<Extension>> = {
  python: () => python(), java: () => java(), c: () => cpp(), cpp: () => cpp(), javascript: () => javascript(),
  typescript: () => javascript({ typescript: true }), tsx: () => javascript({ typescript: true, jsx: true }),
  csharp: () => newer("csharp"), go: () => newer("go"), php: () => newer("php"), kotlin: () => newer("kotlin"),
};

const newer = (language: "csharp" | "go" | "php" | "kotlin") => import("./newerGrammars").then((m) => m.grammarOf(language));

const look = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], color: "var(--hl-keyword)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--hl-string)" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--hl-number)" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "var(--soft)", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "var(--hl-call)" },
  { tag: [tags.typeName, tags.className], color: "var(--hl-type)" },
]);

const frame = EditorView.theme({
  "&": { color: "var(--ink)", backgroundColor: "transparent", fontSize: "13px" },
  ".cm-content": { fontFamily: "var(--code)", lineHeight: "23px", caretColor: "var(--brand)", padding: "10px 0" },
  ".cm-line": { padding: "0 12px 0 10px" },
  ".cm-gutters": { backgroundColor: "transparent", color: "var(--soft)", border: "none", paddingLeft: "6px" },
  ".cm-lineNumbers .cm-gutterElement": { fontFamily: "var(--code)", fontSize: "12px", lineHeight: "23px" },
  "&.cm-focused": { outline: "none" },
  "&.cm-focused .cm-cursor": { borderLeftColor: "var(--brand)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { backgroundColor: "var(--select)" },
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => // a match: its tint, with its strong colour along the edge
    [`.cm-line.r${i}`, { backgroundColor: `var(--r${i})`, boxShadow: `inset 3px 0 var(--c${i})` }])),
  ".cm-line.active": { boxShadow: "inset 6px 0 var(--focus)" },
});

const setMarks = StateEffect.define<{ marks: Mark[]; active: number | null; focus?: Lines[] }>();
const markField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(set, tr) {
    for (const effect of tr.effects) if (effect.is(setMarks)) return decorate(tr.state, effect.value);
    return set.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

function decorate(state: EditorState, { marks, active, focus = [] }: { marks: Mark[]; active: number | null; focus?: Lines[] }): DecorationSet {
  const classes = new Map<number, string>();
  for (const mark of marks)
    for (const [first, last] of mark.lines)
      for (let n = Math.max(1, first); n <= Math.min(last, state.doc.lines); n++)
        if (!classes.has(n)) classes.set(n, `r${mark.tint % 6}${mark.id === active ? " active" : ""}`);
  for (const [first, last] of focus)
    for (let n = Math.max(1, first); n <= Math.min(last, state.doc.lines); n++) classes.set(n, `${classes.get(n) ?? ""} active`.trim());
  const builder = new RangeSetBuilder<Decoration>();
  for (const n of [...classes.keys()].sort((x, y) => x - y))
    builder.add(state.doc.line(n).from, state.doc.line(n).from, Decoration.line({ class: classes.get(n)! }));
  return builder.finish();
}

const NONE: Mark[] = [];

export function CodeEditor({ label, language, value, onChange, readOnly = false, marks = NONE, active = null, focus, onPick, minLines = 12, startIn = false }: {
  label: string; language: Language; value: string; onChange?(text: string): void; readOnly?: boolean;
  marks?: Mark[]; active?: number | null;
  /** Lines to point out besides the marks, such as those a reason is about. */
  focus?: Lines[]; onPick?(id: number): void; minLines?: number;
  /** Put the cursor here at once. */
  startIn?: boolean;
}) {
  useWritten(value, !readOnly && !!onChange);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const grammar = useRef(new Compartment());
  const editable = useRef(new Compartment());
  const latest = useRef({ onChange, onPick, marks });
  latest.current = { onChange, onPick, marks };

  useEffect(() => {
    const shadow = host.current!.shadowRoot ?? host.current!.attachShadow({ mode: "open" });
    const editor = new EditorView({
      root: shadow,
      parent: shadow,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), history(), indentUnit.of("    "), keymap.of([...defaultKeymap, ...historyKeymap]),
          syntaxHighlighting(look), frame, markField, grammar.current.of([]),
          editable.current.of(EditorState.readOnly.of(readOnly)),
          EditorView.contentAttributes.of({ "aria-label": label, "aria-multiline": "true", tabindex: "0", spellcheck: "false" }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) latest.current.onChange?.(update.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            mousedown(event, editorView) {
              const at = editorView.posAtCoords({ x: event.clientX, y: event.clientY });
              if (at === null) return false;
              const line = editorView.state.doc.lineAt(at).number;
              const hit = latest.current.marks.find((m) => m.lines.some(([a, b]) => line >= a && line <= b));
              if (hit) latest.current.onPick?.(hit.id);
              return false;
            },
          }),
        ],
      }),
    });
    view.current = editor;
    if (startIn) editor.focus();
    return () => editor.destroy();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const editor = view.current!;
    if (editor.state.doc.toString() !== value)
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    let current = true;
    const use = (found: Extension) => view.current!.dispatch({ effects: grammar.current.reconfigure(found) });
    const found = GRAMMARS[language]();
    if (found instanceof Promise) {
      use([]);
      found.then((ready) => current && view.current && use(ready), console.warn); // without it, only the colours are missing
    } else use(found);
    return () => void (current = false);
  }, [language]);

  useEffect(() => {
    view.current!.dispatch({ effects: editable.current.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [readOnly]);

  useEffect(() => {
    const editor = view.current!;
    const effects: StateEffect<unknown>[] = [setMarks.of({ marks, active, focus })];
    const to = (focus ?? marks.find((m) => m.id === active)?.lines)?.[0]?.[0];
    if (to && to <= editor.state.doc.lines) effects.push(EditorView.scrollIntoView(editor.state.doc.line(to).from, { y: "center" }));
    editor.dispatch({ effects });
  }, [marks, active, focus, value]);

  return (
    <div className="editor">
      <div ref={host} className="editor-box" style={{ minHeight: `${minLines * 23 + 20}px` }} />
      {marks.length > 0 && onPick && (
        <div className="matches" role="group" aria-label={`Matches in ${label}`}>
          {marks.map((m) => (
            <button key={m.id} type="button" className={`match r${m.tint % 6}${m.id === active ? " on" : ""}`}
                    aria-pressed={m.id === active} onClick={() => onPick(m.id)}
                    aria-label={`Match ${m.id}, ${m.lines.map(([a, b]) => (a === b ? `line ${a}` : `lines ${a} to ${b}`)).join(", ")}`}>
              {m.id}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

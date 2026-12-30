/**
 * A box for writing, with what the checker found underlined. Like CodeEditor, it is CodeMirror in a
 * shadow root of its own, because of the site's security policy; its look is in `frame`.
 */
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { EditorState, type Range, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, keymap, placeholder } from "@codemirror/view";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import type { Issue } from "./types";

export type Writer = { change(from: number, to: number, words: string): void; show(from: number, to: number): void; selected(): { from: number; to: number } };

const frame = EditorView.theme({
  "&": { color: "var(--ink)", backgroundColor: "transparent", fontSize: "16px" },
  ".cm-content": { fontFamily: "var(--text)", lineHeight: "1.75", caretColor: "var(--brand)", padding: "16px 18px", minHeight: "26rem" },
  ".cm-line": { padding: "0" },
  "&.cm-focused": { outline: "none" },
  ".cm-placeholder": { color: "var(--soft)" },
  "&.cm-focused .cm-cursor": { borderLeftColor: "var(--brand)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { backgroundColor: "var(--select)" },
  ".found": { textDecoration: "underline 2px var(--c2)", textUnderlineOffset: "4px", backgroundColor: "var(--r2)", borderRadius: "3px" },
  ".found.spelling": { textDecorationColor: "var(--c4)", backgroundColor: "var(--r4)" },
  ".found.on": { outline: "2px solid var(--focus)" },
});

type Shown = { issues: Issue[]; active: number | null };
const setShown = StateEffect.define<Shown>();
const shownField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(set, change) {
    for (const effect of change.effects) if (effect.is(setShown)) return decorate(change.state, effect.value);
    return set.map(change.changes); // while somebody types, the lines stay with their words
  },
  provide: (field) => EditorView.decorations.from(field),
});
function decorate(state: EditorState, { issues, active }: Shown) {
  const marks: Range<Decoration>[] = issues.filter((i) => i.to > i.from && i.to <= state.doc.length)
    .map((i) => Decoration.mark({ class: `found${i.kind === "Spelling" ? " spelling" : ""}${i.from === active ? " on" : ""}` }).range(i.from, i.to));
  return Decoration.set(marks, true);
}

export function ProseEditor({ value, onChange, issues, active, onPick, writer }: {
  value: string; onChange(text: string): void; issues: Issue[]; active: number | null; onPick(from: number): void; writer: Ref<Writer>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ onChange, onPick, issues });
  latest.current = { onChange, onPick, issues };
  useEffect(() => {
    const shadow = host.current!.shadowRoot ?? host.current!.attachShadow({ mode: "open" });
    const editor = new EditorView({
      root: shadow, parent: shadow,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(), keymap.of([...defaultKeymap, ...historyKeymap]), EditorView.lineWrapping, frame, shownField,
          placeholder("Paste or type an English text here"),
          EditorView.contentAttributes.of({ "aria-label": "Your text", "aria-multiline": "true", tabindex: "0", spellcheck: "false" }),
          EditorView.updateListener.of((update) => update.docChanged && latest.current.onChange(update.state.doc.toString())),
          EditorView.domEventHandlers({
            click(event, editorView) {
              const at = editorView.posAtCoords({ x: event.clientX, y: event.clientY });
              const hit = at === null ? undefined : latest.current.issues.find((i) => at >= i.from && at <= i.to);
              if (hit) latest.current.onPick(hit.from);
              return false;
            },
          }),
        ],
      }),
    });
    view.current = editor;
    return () => editor.destroy();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const editor = view.current!;
    if (editor.state.doc.toString() !== value) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
  }, [value]);
  useEffect(() => view.current!.dispatch({ effects: setShown.of({ issues, active }) }), [issues, active]);
  useImperativeHandle(writer, () => ({
    change: (from, to, words) => view.current!.dispatch({ changes: { from, to, insert: words }, userEvent: "input.correct" }),
    show: (from, to) => view.current!.dispatch({ selection: { anchor: from, head: to }, effects: EditorView.scrollIntoView(from, { y: "center" }) }),
    selected: () => view.current!.state.selection.main,
  }), []);
  return <div ref={host} className="editor-box prose-box" />;
}

/** For tests: code editors live in shadow roots, which Testing Library's queries don't enter. */
export function editor(name: string): HTMLElement {
  for (const host of document.querySelectorAll(".editor-box")) {
    const content = host.shadowRoot?.querySelector<HTMLElement>(`.cm-content[aria-label="${name}"]`);
    if (content) {
      if (content.getAttribute("role") !== "textbox") throw new Error(`${name} is not announced as a text box`);
      return content;
    }
  }
  throw new Error(`No code editor named ${name}`);
}

export const markedLines = (name: string, tint: number) => editor(name).querySelectorAll(`.cm-line.r${tint}`);

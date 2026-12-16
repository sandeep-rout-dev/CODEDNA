/** The engine calls the two students ⟦A⟧ and ⟦B⟧; this fills in what to show instead. */
export const fillNames = (text: string, a: string, b: string) =>
  text.replace(/⟦([AB])⟧/g, (_, side) => (side === "A" ? a : b));

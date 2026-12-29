/** A class's title as a file name, without its ending. */
export const fileName = (title: string) => title.replace(/[^\p{L}\p{M}\p{N} _-]+/gu, " ").trim() || "class";

/** Hands the visitor a file, made here in the browser. */
export function saveAs(bytes: Uint8Array, name: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

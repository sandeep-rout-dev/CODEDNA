import { freeName } from "./read";

/** Files from a drop, including the contents of dropped folders. */
export async function droppedFiles(transfer: DataTransfer): Promise<File[]> {
  const entries = [...transfer.items].map((i) => i.webkitGetAsEntry?.()).filter((e) => e != null);
  if (!entries.length) return [...transfer.files];
  const found: File[] = [];
  const add = (file: File, path: string) =>
    found.push(Object.defineProperty(file, "webkitRelativePath", { value: path }));
  const visit = async (entry: FileSystemEntry, path: string): Promise<void> => {
    if (entry.isFile)
      return void add(await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no)), path);
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    for (let empty = true; ; empty = false) { // a folder is listed in batches of at most 100
      const batch = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
      if (!batch.length) return void (empty && add(new File([], ""), `${path}/`));
      for (const child of batch) await visit(child, `${path}/${child.name}`);
    }
  };
  const taken = new Set<string>(); // two folders from different places can have the same name
  for (const entry of entries) {
    const name = freeName(entry.name, taken);
    taken.add(name);
    await visit(entry, name);
  }
  return found;
}

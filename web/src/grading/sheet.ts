/** A CSV file that is changed in a few cells and is otherwise written back exactly as it came. */

type Cell = { raw: string; value: string };
export type Sheet = { mark: string; separator: string; rows: { cells: Cell[]; end: string }[] };

export function readSheet(text: string): Sheet {
  const mark = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  const body = text.slice(mark.length);
  const separator = separatorOf(body);
  const rows: Sheet["rows"] = [];
  let cells: Cell[] = [];
  let at = 0;
  while (at < body.length) {
    let end = at;
    if (body[at] === '"') {
      end++;
      while (end < body.length && !(body[end] === '"' && body[end + 1] !== '"')) end += body[end] === '"' ? 2 : 1;
      end++; // the closing quotation mark
    }
    while (end < body.length && body[end] !== separator && body[end] !== "\n" && body[end] !== "\r") end++;
    const raw = body.slice(at, end);
    cells.push({ raw, value: raw.startsWith('"') ? raw.slice(1, raw.lastIndexOf('"') || undefined).replaceAll('""', '"') : raw });
    if (body[end] === separator) {
      at = end + 1;
      if (at === body.length) cells.push({ raw: "", value: "" }); // the last cell of a file without a last line break
      if (body[at] === "\n" || body[at] === "\r") {
        cells.push({ raw: "", value: "" });
        end = at;
      } else continue;
    }
    const line = body.slice(end, end + 2) === "\r\n" ? "\r\n" : body.slice(end, end + 1);
    rows.push({ cells, end: line });
    cells = [];
    at = end + line.length;
  }
  if (cells.length) rows.push({ cells, end: "" });
  return { mark, separator, rows };
}

/** The sign that stands between the cells of the first line, outside quotation marks. */
function separatorOf(text: string): string {
  const [first] = text.replace(/"(?:[^"]|"")*"/g, "").split(/[\r\n]/, 1);
  const count = (sign: string) => first.split(sign).length;
  return [",", ";", "\t"].reduce((best, sign) => (count(sign) > count(best) ? sign : best));
}

export const writeSheet = ({ mark, separator, rows }: Sheet) => mark + rows.map((r) => r.cells.map((c) => c.raw).join(separator) + r.end).join("");

/** The sheet with some cells changed; the others keep every character. */
export function fill(sheet: Sheet, changes: { row: number; column: number; value: string }[]): Sheet {
  const rows = sheet.rows.map((r) => ({ ...r, cells: [...r.cells] }));
  for (const { row, column, value } of changes) {
    const { cells } = rows[row];
    while (cells.length <= column) cells.push({ raw: "", value: "" });
    const quote = /["\r\n]/.test(value) || value.includes(sheet.separator) || /^\s|\s$/.test(value);
    cells[column] = { value, raw: quote ? `"${value.replaceAll('"', '""')}"` : value };
  }
  return { ...sheet, rows };
}

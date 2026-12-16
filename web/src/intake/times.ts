/** Read "name, time" rows. Dates inside zips are unreliable, so this is the only source. */

export function readTimes(csv: string, names: string[]) {
  const times: Record<string, string> = Object.create(null); // a name may be "constructor"
  const problems: string[] = [];
  const known = new Map(names.map((n) => [n.trim().toLowerCase(), n]));
  csv.replace(/^﻿/, "").split(/\r\n|\n|\r/).forEach((line, i) => {
    if (!line.trim()) return;
    const [first, second = ""] = cells(line);
    const name = known.get(first.toLowerCase());
    const time = readTime(second);
    if (i === 0 && !name && !time) return; // a header
    if (!name) problems.push(`Line ${i + 1}: no submission is named "${first}".`);
    else if (!time)
      problems.push(`Line ${i + 1}: "${second}" is not clear. Write times like 2026-04-03 10:00.`);
    else times[name] = time;
  });
  return { times, problems };
}

function cells(line: string) {
  const separator = /^(?:"(?:[^"]|"")*"|[^",;\t]*)([,;\t])/.exec(line)?.[1] ?? ",";
  const found: string[] = [];
  const pattern = new RegExp(`(?:^|${separator})\\s*(?:"((?:[^"]|"")*)"|([^${separator}]*))`, "g");
  for (const [, quoted, plain] of line.matchAll(pattern))
    found.push(quoted !== undefined ? quoted.replaceAll('""', '"') : plain.trim());
  return found;
}

/** Year first only: 03/04/2026 means different days in different countries. */
function readTime(text: string): string | null {
  const match = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(?:(Z)|([+-]\d\d):?(\d\d))?$/.exec(text);
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map((x) => Number(x ?? 0));
  const local = new Date(year, month - 1, day, hour, minute, second);
  if (month < 1 || month > 12 || new Date(year, month - 1, day).getDate() !== day) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const [utc, zoneHours, zoneMinutes] = match.slice(7);
  if (!utc && !zoneHours) return local.toISOString();
  const ahead = zoneHours ? Number(zoneHours) * 60 + Number(`${zoneHours[0]}${zoneMinutes}`) : 0;
  if (Math.abs(ahead) > 14 * 60) return null;
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second) - ahead * 60_000).toISOString();
}

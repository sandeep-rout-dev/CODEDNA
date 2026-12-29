/**
 * Submissions as Moodle and Canvas hand them out. Both write the student's name and number into the
 * names of the files; Canvas gives loose files only, so one student can have several.
 *
 *     Asha Das_12345_assignsubmission_file/main.py     Moodle, with a folder for each student
 *     Asha Das_12345_assignsubmission_file_main.py     Moodle, without
 *     dasasha_LATE_12345_67890_main.py                 Canvas
 */
export type Owner = { name: string; ref: string; /** The path inside the submission. */ path: string };

const MOODLE = /^(.+)_(\d+)_assignsubmission_[a-z]+(?:_(.+))?$/;
const CANVAS = /^(.+?)_(?:LATE_)?(\d+)_(\d+)_(.+)$/;

/** Whose each file is, or null if these are not a download from either. `paths` are relative to the class. */
export function ownersOf(paths: string[]): (Owner | null)[] | null {
  const real = paths.filter(Boolean);
  if (!real.length) return null;
  const moodle = paths.map((path) => {
    const [top, ...rest] = path.split("/");
    const found = MOODLE.exec(top);
    return found && { name: found[1], ref: `moodle:${found[2]}`, path: [...(found[3] ? [found[3]] : []), ...rest].join("/") };
  });
  if (moodle.every(Boolean)) return withoutClashes(moodle);

  const canvas = paths.map((path) => {
    const found = path.includes("/") ? null : CANVAS.exec(path);
    return found && { name: found[1], ref: `canvas:${found[2]}`, file: found[3], path: found[4] };
  });
  if (!canvas.every((c) => c !== null)) return null;
  // A teacher's own names can look the same, such as lab_2026_1_main.py. In a real download each
  // number belongs to one name, no two files share theirs, and there is more than one student.
  const names = new Map<string, string>();
  for (const { ref, name } of canvas) if ((names.get(ref) ?? name) !== name) return null;
    else names.set(ref, name);
  if (names.size < 2 || new Set(canvas.map((c) => c.file)).size !== canvas.length) return null;
  return withoutClashes(canvas.map(({ file: _, ...owner }) => owner));
}

/** Two students of one name keep their numbers. */
function withoutClashes(owners: (Owner | null)[]): (Owner | null)[] {
  const refs = new Map<string, Set<string>>();
  for (const o of owners) if (o) refs.set(o.name.toLowerCase(), (refs.get(o.name.toLowerCase()) ?? new Set()).add(o.ref));
  return owners.map((o) => o && (refs.get(o.name.toLowerCase())!.size > 1 ? { ...o, name: `${o.name} (${o.ref.split(":")[1]})` } : o));
}

/** A teacher's templates: the ones saved in this browser together with the ones in their account. */
import { deleteTemplate, listTemplates, putTemplate, type Template } from "../store/db";
import { dropTemplate, keepTemplate, keptTemplates } from "./account";

export type Row = Template & {
  here: boolean; // saved in this browser
  kept: boolean; // in the account
};

const newest = (a: Template, b: Template) => b.createdAt.localeCompare(a.createdAt);

/** `problem` says why the account's templates are missing. The ones in this browser are always there. */
export async function allTemplates(): Promise<{ rows: Row[]; problem: string | null }> {
  const mine = await listTemplates();
  let kept: Template[] = [];
  let problem: string | null = null;
  if (__ACCOUNTS__)
    try {
      kept = await keptTemplates();
    } catch (error) {
      problem = (error as Error).message;
    }
  const rows = mine.map((t): Row => ({ ...t, here: true, kept: kept.some((k) => k.id === t.id) }));
  for (const t of kept) if (!mine.some((m) => m.id === t.id)) rows.push({ ...t, here: false, kept: true });
  return { rows: rows.sort(newest), problem };
}

const plain = ({ id, name, files, createdAt }: Template): Template => ({ id, name, files, createdAt });

/** The account first: if it can't be reached, nothing has changed anywhere. */
export async function rename(row: Row, name: string) {
  if (row.kept) await keepTemplate({ ...row, name });
  if (row.here) await putTemplate({ ...plain(row), name });
}
export async function remove(row: Row) {
  if (row.kept) await dropTemplate(row.id);
  if (row.here) await deleteTemplate(row.id);
}


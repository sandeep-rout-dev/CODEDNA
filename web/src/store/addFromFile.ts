import { isUnsaved, markBackedUp, putClass, putMarks, putReview, putTests } from "./db";
import { fromFile } from "./saveFile";

/** Keeps the class of a .codedna file in this browser, and returns its new id. */
export async function addFromFile(file: File): Promise<string> {
  const { class: opened, reviews, tests, marks } = fromFile(new Uint8Array(await file.arrayBuffer()));
  await putClass(opened).catch((error) => { if (!isUnsaved(opened.id)) throw error; });
  for (const [key, review] of Object.entries(reviews)) await putReview(opened.id, key, review);
  if (tests) await putTests(opened.id, tests);
  if (marks) await putMarks(opened.id, marks);
  await markBackedUp(opened.id);
  return opened.id;
}

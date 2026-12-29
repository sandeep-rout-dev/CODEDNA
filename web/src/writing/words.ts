/** Words that somebody added to the dictionary. They are kept in this browser only. */
const KEY = "codedna-words";
const MOST = 2_000;

export function ownWords(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((w): w is string => typeof w === "string" && w.length < 100).slice(-MOST) : [];
  } catch {
    return [];
  }
}

/** The list after a change. If it can't be kept, it still counts until the page is closed. */
export function keepWords(words: string[]): string[] {
  const all = [...new Set(words)].slice(-MOST);
  try {
    if (all.length) localStorage.setItem(KEY, JSON.stringify(all));
    else localStorage.removeItem(KEY);
  } catch {
    // not allowed here
  }
  return all;
}

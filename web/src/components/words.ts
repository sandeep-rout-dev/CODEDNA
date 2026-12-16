/** Small wording helpers shared by the pages. */
import type { Review } from "../store/db";

export const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

export const STATUS: Record<Review["status"], string> = {
  none: "Not looked at", looked: "Looked at", followup: "Follow up", clear: "No concern",
};

export const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export const moment = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

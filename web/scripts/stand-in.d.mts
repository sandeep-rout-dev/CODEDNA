import type { IncomingMessage, ServerResponse } from "node:http";
import type { Pool } from "pg";
export const PEOPLE: Record<"asha" | "bilal", { name: string; email: string }>;
export function standIn(site: string): Promise<{
  pool: Pool; passedOn: { address: string; key: string; body: any }[]; broken: boolean; answer(request: Request): Promise<Response | null>; stop(): Promise<void>;
}>;
export function handle(server: unknown, site: string, request: IncomingMessage, response: ServerResponse): Promise<boolean>;

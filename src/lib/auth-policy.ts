import type { Db } from "@/db";
import { clearUse, countUse } from "./limits";
const emailKey = (email: string) =>
  `sign-in-email:${email.trim().toLowerCase()}`;
export const MAX_SESSION_AGE_MS = 30 * 86400000;
export function sessionTooOld(createdAt: Date, now = Date.now()) {
  return now - createdAt.getTime() >= MAX_SESSION_AGE_MS;
}
/** Five sign-in attempts per email address in 15 minutes, whatever the network. */
export async function emailAttemptAllowed(
  email: string,
  options: { now?: number; db?: Db } = {},
) {
  return (await countUse(emailKey(email), 5, 15 * 60000, options)).allowed;
}
export function clearEmailAttempts(email: string, db?: Db) {
  return clearUse(emailKey(email), db);
}

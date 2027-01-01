import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  clearEmailAttempts,
  emailAttemptAllowed,
  MAX_SESSION_AGE_MS,
  sessionTooOld,
} from "@/lib/auth-policy";
import { resetDb, setupDb, teardownDb } from "./helpers/db";
describe("sign-in abuse policy", () => {
  beforeAll(setupDb);
  beforeEach(resetDb);
  afterAll(teardownDb);
  it("blocks a sixth attempt across case/whitespace variants and recovers after expiry", async () => {
    const attempt = (email: string, now = 1000) => emailAttemptAllowed(email, { now });
    for (let n = 0; n < 5; n++)
      expect(await attempt(n % 2 ? " OWNER@example.com " : "owner@example.com")).toBe(true);
    expect(await attempt("owner@example.com")).toBe(false);
    expect(await attempt("other@example.com")).toBe(true);
    expect(await attempt("owner@example.com", 1000 + 15 * 60000)).toBe(true);
  });
  it("forgets failed attempts after a successful sign-in", async () => {
    for (let n = 0; n < 6; n++) await emailAttemptAllowed("owner@example.com");
    await clearEmailAttempts("Owner@example.com");
    expect(await emailAttemptAllowed("owner@example.com")).toBe(true);
  });
  it("limits absolute session age independently of sliding expiry", () => {
    const created = new Date("2026-01-01T00:00:00Z");
    expect(sessionTooOld(created, created.getTime() + MAX_SESSION_AGE_MS - 1)).toBe(false);
    expect(sessionTooOld(created, created.getTime() + MAX_SESSION_AGE_MS)).toBe(true);
  });
});

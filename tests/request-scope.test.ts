import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { closeDb, getDb } from "@/db";
import { createPayPalClient } from "@/lib/paypal/client";
import { perRequest, withRequestScope } from "@/lib/request-scope";
const url = "postgres://test:test@localhost:1/test";
describe("one set of connections per request", () => {
  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", url);
  });
  afterAll(async () => {
    await closeDb();
    vi.unstubAllEnvs();
  });
  it("keeps one database client within a request, even after waiting, and never shares it", async () => {
    const request = () =>
      withRequestScope(url, async () => {
        const first = getDb();
        await new Promise((r) => setTimeout(r, 5));
        expect(getDb()).toBe(first);
        return first;
      });
    const [a, b] = await Promise.all([request(), request()]);
    expect(a).not.toBe(b);
    expect(a.$client).not.toBe(b.$client);
    expect(getDb().$client).not.toBe(a.$client);
  });
  it("makes a value once per request and once for an ordinary server", () => {
    const value = perRequest(() => ({}));
    expect(value()).toBe(value());
    const [a, b] = [withRequestScope(url, () => [value(), value()]), withRequestScope(url, () => [value()])];
    expect(a[0]).toBe(a[1]);
    expect(a[0]).not.toBe(b[0]);
    expect(a[0]).not.toBe(value());
  });
  it("never waits for a PayPal sign-in that another request started", async () => {
    let calls = 0;
    const answer = () => Response.json({ access_token: "token", expires_in: 3600 });
    const client = createPayPalClient(
      { clientId: "id", clientSecret: "secret", environment: "sandbox" },
      {
        pace: async () => undefined,
        // The first request is stopped before its answer arrives, so its call never ends.
        fetch: (async () => (++calls === 1 ? new Promise<Response>(() => undefined) : answer())) as typeof fetch,
      },
    );
    void withRequestScope(url, () => client.accessToken());
    await expect(withRequestScope(url, () => client.accessToken())).resolves.toMatchObject({ access_token: "token" });
    await withRequestScope(url, () => client.accessToken());
    expect(calls).toBe(2);
  });
  it("never opens the database while a file is loading", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
      );
    const early = files("src").filter((f) =>
      /^(export )?(const|let|var) (?![^\n]*=>)[^\n]*(getDb|getAuth|createMerchantAuth)\(\)/m.test(readFileSync(f, "utf8")),
    );
    expect(early).toEqual([]);
  });
});

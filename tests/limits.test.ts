import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { limits } from "@/db/schema";
import { purgeOperationalMetadata } from "@/lib/db/purge-tenants";
import { allowRequest, allowRequestPer, headerIp } from "@/lib/rate-limit";
import { resetDb, setupDb, teardownDb } from "./helpers/db";
describe("request limits", () => {
  beforeAll(setupDb);
  beforeEach(resetDb);
  afterAll(teardownDb);
  it("counts every key on its own and starts again when the window ends", async () => {
    for (let n = 0; n < 20; n++) expect(await allowRequest("ip:a", 20, 10000)).toBe(true);
    expect(await allowRequest("ip:a", 20, 10000)).toBe(false);
    expect(await allowRequest("ip:b", 20, 10000)).toBe(true);
    expect(await allowRequest("ip:a", 20, 10000 + 60000)).toBe(true);
  });
  it("lets no extra request through when many arrive together", async () => {
    const answers = await Promise.all(Array.from({ length: 30 }, () => allowRequestPer("rush", 7, 60000)));
    expect(answers.filter(Boolean)).toHaveLength(7);
  });
  it("stores no address in readable form and clears old counters", async () => {
    await allowRequest("sign-in:203.0.113.7", 5, 10000);
    const [row] = await getDb().select().from(limits);
    expect(row.key).not.toContain("203.0.113.7");
    await purgeOperationalMetadata();
    expect(await getDb().select().from(limits)).toEqual([]);
  });
  it("trusts Cloudflare's own address header before one a visitor can send", () => {
    expect(headerIp(new Headers({ "x-forwarded-for": "198.51.100.1", "cf-connecting-ip": "203.0.113.7" }))).toBe("203.0.113.7");
    expect(headerIp(new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBe("198.51.100.1");
    expect(headerIp(new Headers())).toBe("unknown");
  });
});

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
const mocks = vi.hoisted(() => ({ session: vi.fn(), member: vi.fn() }));
vi.mock("@/lib/dal", () => ({ getSession: mocks.session, memberMerchant: mocks.member }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { POST } from "@/app/api/analyst/ask/route";
import { getDb } from "@/db";
import { aiCalls, merchantUsers, user } from "@/db/schema";
import { answerQuestion, chatTools, inDollars, type ChatEvent } from "@/lib/ai/analyst-chat";
import { AiQuotaExceeded, AiRefused } from "@/lib/ai/client";
import { customerKey } from "@/lib/crypto/tenant";
import { seedHistory } from "@/lib/demo/history";
import { fixture, purchase, resetDb, setupDb, teardownDb } from "./helpers/db";
type Shop = Awaited<ReturnType<typeof fixture>>;
type Params = { messages: { role: string; content: unknown }[]; tool_choice: { type: string }; system: { text: string }[]; tools: { name: string }[] };
const call = (name: string, input: unknown) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t" + Math.random(), name, input }] });
const say = (text: string) => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });
/** Answers each request with the next reply and keeps what was asked. */
function fakeClaude(...replies: { stop_reason: string; content: Record<string, unknown>[] }[]) {
  const asked: Params[] = [];
  const stream = (params: Params) => {
    asked.push(structuredClone(params));
    const reply = replies[Math.min(asked.length, replies.length) - 1];
    return {
      request_id: "req_test",
      async *[Symbol.asyncIterator]() {
        yield { type: "message_start", message: { usage: { input_tokens: 10, cache_read_input_tokens: 5, cache_creation_input_tokens: 0 } } };
        for (const block of reply.content) {
          yield { type: "content_block_start", content_block: block };
          if (block.type === "text") yield { type: "content_block_delta", delta: { type: "text_delta", text: block.text } };
        }
        yield { type: "message_delta", usage: { output_tokens: 7 } };
      },
      finalMessage: async () => reply,
    };
  };
  return { client: { messages: { stream } } as unknown as Anthropic, asked };
}
async function collect(events: AsyncGenerator<ChatEvent>) {
  const all: ChatEvent[] = [];
  for await (const e of events) all.push(e);
  return all;
}
async function owner(shop: Shop) {
  const id = randomUUID();
  await getDb().insert(user).values({ id, name: "Owner", email: id + "@example.com" });
  await getDb().insert(merchantUsers).values({ userId: id, merchantId: shop.id });
  return { userId: id, merchantId: shop.id, ai: { kind: "owner" } as const };
}
const question = { question: "Who is next?", earlier: [] },
  signal = new AbortController().signal;
const results = (asked: Params[]) => asked.at(-1)!.messages.at(-1)!.content as { content: string; is_error: boolean }[];
describe("questions to the Analyst", () => {
  beforeAll(setupDb);
  beforeEach(async () => {
    await resetDb();
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("AI_ENABLED", "true");
  });
  afterAll(teardownDb);
  it("looks facts up, then answers, and counts every call", async () => {
    const shop = await fixture(),
      actor = await owner(shop);
    await purchase(shop, { id: "A", account: "BUYER_A" });
    const { client, asked } = fakeClaude(call("list_regulars", { order: "closest_to_reward", limit: 5 }), say("One regular."));
    const events = await collect(answerQuestion(question, shop, actor, signal, client));
    expect(events).toEqual([{ step: chatTools.list_regulars.step }, { text: "One regular." }]);
    const [result] = results(asked);
    expect(result.is_error).toBe(false);
    expect(result.content).toContain("Regular #");
    // Only the short public code leaves the app, never the full key.
    expect(JSON.stringify(asked)).not.toContain(customerKey(shop.id, "BUYER_A"));
    expect(await getDb().select({ status: aiCalls.status, out: aiCalls.outputTokens, kind: aiCalls.actorKind }).from(aiCalls)).toEqual([
      { status: "SUCCEEDED", out: 7, kind: "owner" },
      { status: "SUCCEEDED", out: 7, kind: "owner" },
    ]);
  });
  it("calls sample customers sample customers and keeps them out of the reward list", async () => {
    const shop = await fixture(),
      actor = await owner(shop);
    await seedHistory("rosas", "cafe", 5, 30);
    const ask = async (order: string) => {
      const { client, asked } = fakeClaude(call("list_regulars", { order, limit: 5 }), say("ok"));
      await collect(answerQuestion(question, shop, actor, signal, client));
      return results(asked)[0].content;
    };
    expect(await ask("most_visits")).toContain("sampleCustomer");
    expect(await ask("most_visits")).not.toContain("Staff");
    expect(await ask("closest_to_reward")).toBe("<untrusted_data>[]</untrusted_data>");
  });
  it("runs every look-up for the actor's own business only", async () => {
    const shop = await fixture(),
      other = await fixture(undefined, "salon"),
      actor = await owner(shop);
    await purchase(other, { id: "B", account: "BUYER_B" });
    const inputs: Record<string, unknown> = { list_regulars: { order: "most_visits", limit: 3 }, daily_activity: { days: 7 }, program_metrics: { days: 30 }, risk_flags: { days: 30 }, explain_customer: { code: "#" + customerKey(other.id, "BUYER_B").slice(0, 4) }, backtest_rule: { changes: { windowDays: 90 } }, return_rates: {} };
    expect(Object.keys(inputs).toSorted()).toEqual(Object.keys(chatTools).toSorted());
    for (const [name, input] of Object.entries(inputs)) {
      const { client, asked } = fakeClaude(call(name, input), say("ok"));
      await collect(answerQuestion(question, shop, actor, signal, client));
      const [result] = results(asked);
      expect(result.is_error, name + ": " + result.content).toBe(false);
      expect(result.content).not.toContain(customerKey(other.id, "BUYER_B").slice(0, 4).toUpperCase());
    }
  });
  it("tells Claude about a wrong look-up instead of failing", async () => {
    const shop = await fixture(),
      actor = await owner(shop);
    for (const wrong of [call("delete_everything", {}), call("program_metrics", { days: 9999 }), call("backtest_rule", { changes: { rewardCents: -5 } })]) {
      const { client, asked } = fakeClaude(wrong, say("Sorry."));
      expect(await collect(answerQuestion(question, shop, actor, signal, client))).toContainEqual({ text: "Sorry." });
      expect(results(asked)[0].is_error).toBe(true);
    }
  });
  it("hands amounts over as dollars, whatever unit they are stored in", async () => {
    expect(inDollars({ monthlyCostCents: 5067, costCents90: 15200, days: 30, runs: [{ amountCents: 5 }], at: null })).toEqual({ monthlyCost: "$50.67", cost90: "$152.00", days: 30, runs: [{ amount: "$0.05" }], at: null });
    expect(inDollars({ progress: { type: "SPEND_MILESTONE", current: 1250, target: 4000, rewardCents: 300 } })).toEqual({ progress: { type: "SPEND_MILESTONE", current: "$12.50", target: "$40.00", reward: "$3.00" } });
    expect(inDollars({ progress: { type: "VISIT_MILESTONE", current: 4, target: 5 } })).toEqual({ progress: { type: "VISIT_MILESTONE", current: 4, target: 5 } });
    expect(inDollars({ progress_kind: "spend", progress_current: "1250", spend_90d: "12.5" })).toEqual({ progress_kind: "spend", progress_current: "$12.50", spend_90d: "$12.50" });
    const shop = await fixture(),
      actor = await owner(shop);
    await purchase(shop, { id: "A", account: "BUYER_A", amount: 550 });
    for (const [name, input] of [["list_regulars", { order: "highest_spend", limit: 1 }], ["daily_activity", { days: 2 }], ["program_metrics", { days: 30 }], ["backtest_rule", { changes: {} }]] as const) {
      const { client, asked } = fakeClaude(call(name, input), say("ok"));
      await collect(answerQuestion(question, shop, actor, signal, client));
      expect(results(asked)[0].content, name).toMatch(/"\$\d+\.\d\d"/);
      expect(results(asked)[0].content, name).not.toMatch(/Cents\d*"/);
    }
  });
  it("adds the days up itself", async () => {
    const shop = await fixture(),
      actor = await owner(shop);
    for (const [id, daysAgo, amount] of [["A", 0, 550], ["B", 1, 1005], ["C", 2, 320]] as const) await purchase(shop, { id, account: id, amount, at: new Date(Date.now() - daysAgo * 86400000) });
    const { client, asked } = fakeClaude(call("daily_activity", { days: 5 }), say("ok"));
    await collect(answerQuestion(question, shop, actor, signal, client));
    expect(results(asked)[0].content).toContain('"total":{"visits":3,"qualifying_visits":3,"revenue":"$18.75"');
  });
  it("must answer on the fifth call", async () => {
    const shop = await fixture(),
      { client, asked } = fakeClaude(call("return_rates", {}));
    await collect(answerQuestion(question, shop, await owner(shop), signal, client));
    expect(asked.map((a) => a.tool_choice.type)).toEqual(["auto", "auto", "auto", "auto", "none"]);
  });
  it("sends earlier questions along and keeps its rules in the system prompt", async () => {
    const shop = await fixture(),
      { client, asked } = fakeClaude(say("Yes."));
    await collect(answerQuestion({ question: "And now?", earlier: [{ question: "First?", answer: "No." }] }, shop, await owner(shop), signal, client));
    expect(asked[0].messages.map((m) => m.content)).toEqual(["First?", "No.", "And now?"]);
    expect(asked[0].system[0].text).toContain("You only read.");
  });
  it("stops a visitor at the daily limit and passes a refusal on", async () => {
    const shop = await fixture(),
      actor = { ...(await owner(shop)), ai: { kind: "viewer", key: "visitor" } as const };
    vi.stubEnv("AI_MAX_VIEWER_TURNS_PER_IP_PER_DAY", "1");
    await collect(answerQuestion(question, shop, actor, signal, fakeClaude(say("ok")).client));
    await expect(collect(answerQuestion(question, shop, actor, signal, fakeClaude(say("ok")).client))).rejects.toBeInstanceOf(AiQuotaExceeded);
    vi.stubEnv("AI_MAX_VIEWER_TURNS_PER_IP_PER_DAY", "15");
    await expect(collect(answerQuestion(question, shop, actor, signal, fakeClaude({ stop_reason: "refusal", content: [] }).client))).rejects.toBeInstanceOf(AiRefused);
  });
  it("answers strangers and wrong input with a plain message", async () => {
    const shop = await fixture(),
      actor = await owner(shop),
      ask = (body: unknown) => POST(new Request("https://app.test/api/analyst/ask", { method: "POST", headers: { origin: "https://app.test" }, body: JSON.stringify(body) }));
    mocks.session.mockResolvedValue(null);
    expect((await ask({ question: "Hi" })).status).toBe(401);
    mocks.session.mockResolvedValue({ user: { id: actor.userId }, session: { id: "s" } });
    mocks.member.mockResolvedValue({ merchant: shop, role: "VIEWER" });
    expect((await ask({ question: " " })).status).toBe(400);
    expect((await ask({ question: "x".repeat(501) })).status).toBe(400);
    vi.stubEnv("AI_MAX_VIEWER_TURNS_PER_DAY", "0");
    const limited = await ask({ question: "Hi" });
    expect(limited.headers.get("content-type")).toContain("x-ndjson");
    expect(JSON.parse(await limited.text())).toEqual({ error: expect.stringContaining("today's demo") });
  });
});

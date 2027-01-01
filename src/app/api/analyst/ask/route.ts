import { AiBudgetExhausted, AiNeedsConnection, AiQuotaExceeded, AiRefused, AiUnavailable } from "@/lib/ai/client";
import { answerQuestion, askSchema } from "@/lib/ai/analyst-chat";
import { loadMerchant } from "@/lib/merchants";
import { ApiError, apiActor, apiFailure, readJson } from "@/lib/studio/api-actor";
export const runtime = "nodejs";
/** What the page shows when a question cannot be answered. */
function problem(e: unknown, visitor: boolean) {
  if (e instanceof AiBudgetExhausted) return "The Analyst is resting until tomorrow. Everything else still works.";
  if (e instanceof AiNeedsConnection) return "Connect PayPal to use the Analyst.";
  if (e instanceof AiQuotaExceeded)
    return visitor ? "That's all the Analyst questions for today's demo. Everything else still works." : "Today's Analyst limit is reached. It starts again at midnight UTC.";
  if (e instanceof AiRefused) return "The Analyst can't answer that one. Try a question about your regulars, rewards or rule.";
  if (e instanceof AiUnavailable) return "The Analyst is unavailable right now.";
  return "The answer was interrupted. Try again.";
}
/** One question in, one line of JSON per event out: `{step}`, `{text}`, then `{done}` or `{error}`. */
export async function POST(request: Request) {
  try {
    const actor = await apiActor(request, { allowViewer: true, perMinute: ["analyst-turn", 10] }),
      ask = askSchema.safeParse(await readJson(request, 32768));
    if (!ask.success) throw new ApiError(400, "Ask a question of up to 500 characters.");
    const merchant = await loadMerchant(actor.merchant.slug, true);
    if (!merchant) throw new ApiError(409, "Finish setup first, so there is a program to ask about.");
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(90000)]),
      encoder = new TextEncoder(),
      ai = actor.viewerKey ? ({ kind: "viewer", key: actor.viewerKey } as const) : ({ kind: "owner" } as const);
    const stream = new ReadableStream({
      async start(controller) {
        const send = (value: unknown) => {
          // The visitor may have closed the page.
          if (!request.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(value) + "\n"));
        };
        try {
          for await (const event of answerQuestion(ask.data, merchant, { userId: actor.userId, merchantId: actor.merchantId, ai }, signal)) send(event);
          send({ done: true });
        } catch (e) {
          if (!(e instanceof AiUnavailable) && !request.signal.aborted)
            console.error(JSON.stringify({ action: "analyst_question_failed", error: e instanceof Error ? e.name : "unknown", status: (e as { status?: number }).status }));
          send({ error: problem(e, Boolean(actor.viewerKey)) });
        }
        if (!request.signal.aborted) controller.close();
      },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "private, no-store" } });
  } catch (e) {
    return apiFailure(e);
  }
}

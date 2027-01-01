"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
type Exchange = { id: number; question: string; answer: string; steps: string[]; state: "working" | "done" | "failed"; error?: string };
const STARTERS = [
  "Who are my most frequent regulars?",
  "What would a 90-day window cost compared with today's rule?",
  "Who hasn't been back for a while?",
  "How did the last 7 days go?",
];
/** Plain paragraphs and "- " lists; the Analyst is told to write nothing else. */
function Answer({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const list = /^[-•] /.test(line),
      last = blocks.at(-1);
    if (list && last?.list) last.lines.push(line.slice(2));
    else blocks.push({ list, lines: [list ? line.slice(2) : line] });
  }
  return blocks.map((b, i) =>
    b.list ? (
      <ul key={i} className="flex flex-col gap-1" style={{ paddingLeft: 20, listStyle: "disc" }}>
        {b.lines.map((l, j) => (
          <li key={j}>{l}</li>
        ))}
      </ul>
    ) : (
      <p key={i}>{b.lines[0]}</p>
    ),
  );
}
export function AnalystChat({ initial }: { initial: string }) {
  const [question, setQuestion] = useState(initial),
    [talk, setTalk] = useState<Exchange[]>([]),
    request = useRef<AbortController | null>(null),
    end = useRef<HTMLDivElement>(null);
  const working = talk.at(-1)?.state === "working";
  useEffect(() => () => request.current?.abort(), []);
  const change = (id: number, edit: (e: Exchange) => Partial<Exchange>) => setTalk((all) => all.map((e) => (e.id === id ? { ...e, ...edit(e) } : e)));
  async function ask(text: string) {
    const asked = text.trim();
    if (!asked || working) return;
    const id = Date.now(),
      earlier = talk.filter((e) => e.state === "done").slice(-3).map((e) => ({ question: e.question, answer: e.answer.slice(0, 4000) }));
    setTalk((all) => [...all, { id, question: asked, answer: "", steps: [], state: "working" }]);
    setQuestion("");
    requestAnimationFrame(() => end.current?.scrollIntoView({ block: "nearest" }));
    const abort = (request.current = new AbortController());
    let finished = false;
    const fail = (error: string) => change(id, () => ({ state: "failed", error }));
    try {
      const response = await fetch("/api/analyst/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: asked, earlier }), signal: abort.signal });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return fail(body.error ?? "The Analyst is unavailable right now.");
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (rest + value).split("\n");
        rest = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line) as { step?: string; text?: string; done?: boolean; error?: string };
          // What was written before a look-up only announced it.
          if (event.step) change(id, (e) => ({ answer: "", steps: e.steps.includes(event.step!) ? e.steps : [...e.steps, event.step!] }));
          if (event.text) change(id, (e) => ({ answer: e.answer + event.text }));
          if (event.done || event.error) finished = true;
          if (event.done) change(id, () => ({ state: "done" }));
          if (event.error) fail(event.error);
        }
      }
      if (!finished) fail("The answer was interrupted. Try again.");
    } catch {
      if (!abort.signal.aborted) fail("The answer was interrupted. Try again.");
    }
  }
  return (
    <section className="card card-pad flex flex-col gap-5" aria-label="Ask the Analyst" style={{ maxWidth: 760 }}>
      {talk.length > 0 && (
        <div className="flex flex-col gap-6" role="log" aria-live="polite" aria-busy={working}>
          {talk.map((e) => (
            <article key={e.id} className="flex flex-col gap-2" style={{ fontSize: 15, lineHeight: 1.6 }}>
              <h2 style={{ fontSize: 15, fontWeight: 600 }}>{e.question}</h2>
              {e.steps.length > 0 && <p className="caption">{e.steps.join(" · ")}</p>}
              <div className="flex flex-col gap-2 text-2">
                <Answer text={e.answer} />
              </div>
              {e.state === "working" && !e.answer && (
                <p role="status" className="status-line">
                  <span className="spinner" aria-hidden="true" />
                  Working on it…
                </p>
              )}
              {e.error && (
                <p role="alert" className="field-error">
                  {e.error}
                </p>
              )}
            </article>
          ))}
          <div ref={end} />
        </div>
      )}
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(question);
        }}
      >
        <label className="field">
          <span className="field-label">Your question</span>
          <textarea
            className="textarea"
            value={question}
            maxLength={500}
            rows={2}
            style={{ minHeight: 68 }}
            placeholder="For example: which regulars are close to a reward?"
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void ask(question);
              }
            }}
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="caption">Answers are written by AI from your own data. Check before you act on them.</span>
          <button type="submit" className="btn btn-primary" disabled={working || !question.trim()}>
            Ask
            <Icon name="arrowRight" size={16} />
          </button>
        </div>
      </form>
      {!talk.length && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Questions to start with">
          {STARTERS.map((s) => (
            <button key={s} type="button" className="btn btn-secondary btn-sm" style={{ whiteSpace: "normal", textAlign: "left", height: "auto", paddingBlock: 8 }} onClick={() => void ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

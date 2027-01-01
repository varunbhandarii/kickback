import { countUse } from "./limits";
/** Client IP from incoming headers (server actions and server components). */
export function headerIp(headers: Headers) {
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}
export const clientIp = (request: Request) => headerIp(request.headers);
/** At most `max` requests per minute for `key`. */
export function allowRequest(key: string, max: number, now?: number) {
  return allowRequestPer(key, max, 60000, now);
}
/** At most `max` requests per `windowMs` for `key`, counted across every running copy. */
export async function allowRequestPer(
  key: string,
  max: number,
  windowMs: number,
  now?: number,
) {
  return (await countUse(`${windowMs}:${key}`, max, windowMs, { now })).allowed;
}
export function limited() {
  return Response.json(
    { error: "Too many requests. Try again shortly." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
}

import { AsyncLocalStorage } from "node:async_hooks";
type Scope = { databaseUrl: string };
const shared = globalThis as unknown as {
  kickbackScope?: AsyncLocalStorage<Scope>;
};
const scope = (shared.kickbackScope ??= new AsyncLocalStorage<Scope>());
/** An ordinary server is one scope that lasts as long as the process. */
const wholeProcess = {};
/**
 * Everything started by `run` belongs to one request. Cloudflare does not let
 * a connection, timer or pending call of one request be used by another.
 */
export function withRequestScope<T>(databaseUrl: string, run: () => T): T {
  return scope.run({ databaseUrl }, run);
}
export function requestDatabaseUrl() {
  return scope.getStore()?.databaseUrl;
}
/** A value that each request makes for itself; an ordinary server makes it once. */
export function perRequest<T>(make: () => T): () => T {
  const values = new WeakMap<object, { value: T }>();
  return () => {
    const owner = scope.getStore() ?? wholeProcess;
    let found = values.get(owner);
    if (!found) values.set(owner, (found = { value: make() }));
    return found.value;
  };
}

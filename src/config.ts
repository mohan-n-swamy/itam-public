// Runtime-served config (G-12a): read from process.env at call time, never
// build-inlined. The scaffold's one concrete instance of the doctrine C0.md
// carried forward — the API framework and its full config surface are
// NEEDS_LIVE_WIRE / N-STACK-descended (C0a-3) and land with that component.
export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  return url;
}

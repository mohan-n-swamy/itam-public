import type { VendorCallResult } from '../licence-engine.js';

/** Offline seam: callers supply credentials and transport. Nothing is runtime-wired. */
export type ProviderTransport = (url: string, init: RequestInit) => Promise<Response>;
export type ProviderResult = VendorCallResult & Readonly<{
  verified_identity?: string;
  verified_at?: string;
  verified_tenant_id?: string;
  retry_after_seconds?: number;
}>;

export class ProviderFailure extends Error {
  constructor(readonly code: string, readonly retryable = false, readonly retryAfter?: number) {
    super(code); // Never retain provider bodies, token errors or request URLs.
  }
}

export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ProviderFailure('INVALID_RESPONSE', true);
  return value as Record<string, unknown>;
}
export function required(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000) throw new ProviderFailure('INVALID_MAPPING');
  return value;
}
export function strings(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every(v => typeof v === 'string')) throw new ProviderFailure('INVALID_RESPONSE', true);
  return value;
}
export const segment = (value: string): string => encodeURIComponent(required(value));

export class ProviderHttp {
  constructor(
    private readonly transport: ProviderTransport,
    private readonly token: () => Promise<string>,
    private readonly origins: readonly string[],
    private readonly timeoutMs = 10_000,
    private readonly maxBytes = 1_048_576,
    private readonly now: () => Date = () => new Date(),
  ) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 60_000 ||
        !Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 4_194_304) throw new ProviderFailure('INVALID_HTTP_LIMIT');
  }

  async request(url: string, method = 'GET', body?: unknown, extraHeaders?: Record<string, string>): Promise<{status: number; body: unknown}> {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !this.origins.includes(parsed.origin) || parsed.username || parsed.password || parsed.hash) {
      throw new ProviderFailure('UNTRUSTED_ENDPOINT');
    }
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => { abort.abort(); reject(new ProviderFailure('PROVIDER_TIMEOUT', true)); }, this.timeoutMs);
    });
    try {
      return await Promise.race([deadline, (async () => {
        const token = await this.token();
        if (abort.signal.aborted) throw new ProviderFailure('PROVIDER_TIMEOUT', true);
        if (!token || /[\r\n]/.test(token)) throw new ProviderFailure('CREDENTIAL_UNAVAILABLE');
        const response = await this.transport(url, {
          method, redirect: 'error', signal: abort.signal,
          headers: { ...extraHeaders, authorization: `Bearer ${token}`, accept: 'application/json', 'content-type': 'application/json' },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        const discard = () => { void response.body?.cancel().catch(() => undefined); };
        if (response.redirected || (response.status >= 300 && response.status < 400)) { discard(); throw new ProviderFailure('REDIRECT_REFUSED'); }
        if (response.status === 429 || response.status >= 500) {
          const retry = response.headers.get('retry-after');
          const seconds = retry === null ? NaN : /^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry) - this.now().getTime()) / 1000;
          discard();
          throw new ProviderFailure(`HTTP_${response.status}`, true, Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : undefined);
        }
        if (!response.ok && response.status !== 404) { discard(); throw new ProviderFailure(`HTTP_${response.status}`); }
        if (response.status === 404) { discard(); return { status: 404, body: null }; }
        const reader = response.body?.getReader();
        if (!reader) return { status: response.status, body: null };
        const chunks: Uint8Array[] = [];
        let length = 0;
        const cancel = () => { void reader.cancel().catch(() => undefined); };
        abort.signal.addEventListener('abort', cancel, {once: true});
        try {
          for (;;) {
            const chunk = await reader.read();
            if (chunk.done) break;
            length += chunk.value.byteLength;
            if (length > this.maxBytes) throw new ProviderFailure('RESPONSE_TOO_LARGE', true);
            chunks.push(chunk.value);
          }
        } finally {
          abort.signal.removeEventListener('abort', cancel);
          cancel();
        }
        if (abort.signal.aborted) throw new ProviderFailure('PROVIDER_TIMEOUT', true);
        const bytes = Buffer.concat(chunks);
        return { status: response.status, body: bytes.length ? JSON.parse(bytes.toString('utf8')) as unknown : null };
      })()]);
    } catch (error) {
      if (error instanceof ProviderFailure) throw error;
      throw new ProviderFailure('PROVIDER_IO_OR_RESPONSE_ERROR', true);
    } finally {
      clearTimeout(timer);
      abort.abort();
    }
  }
}

/** One invocation, no sleep/retry or idempotency claims. Durable caller owns attempts. */
export async function outcome(key: string, run: () => Promise<string>, now: () => Date): Promise<ProviderResult> {
  try {
    required(key);
    const identity = await run();
    return { idempotency_key: key, status: 'verified', attempts: 1, last_error: null, verified_identity: identity, verified_at: now().toISOString() };
  } catch (error) {
    const failure = error instanceof ProviderFailure ? error : new ProviderFailure('PROVIDER_ERROR', true);
    return { idempotency_key: key, status: failure.retryable ? 'pending' : 'failed', attempts: 1,
      last_error: failure.code, ...(failure.retryAfter === undefined ? {} : { retry_after_seconds: failure.retryAfter }) };
  }
}

export function pending(code: string): never { throw new ProviderFailure(code, true); }

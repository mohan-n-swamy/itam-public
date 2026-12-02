import { request as httpsRequest } from 'node:https';
import type { ClientRequest, IncomingMessage, RequestOptions } from 'node:http';
import type { hrmsFeedFetcher, hrmsRawEmployee } from './hrms-sync.js';

type Request = (url: URL, options: RequestOptions, callback: (response: IncomingMessage) => void) => ClientRequest;
const MAX_RESPONSE_BYTES = 32 * 1024 * 1024;

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`NEEDS_LIVE_WIRE: missing runtime config ${name}`);
  return value;
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Supports hrms's GET body. No redirects or automatic retries.
 * Errors exclude vendor bodies, credentials, tokens and URLs. */
async function requestJson(request: Request, url: URL, method: 'GET' | 'POST', body: object,
  timeoutMs: number, stage: string, token?: string): Promise<unknown> {
  const payload = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    let timedOut = false;
    const req = request(url, {
      method,
      headers: {
        'content-type': 'application/json', accept: 'application/json',
        'content-length': Buffer.byteLength(payload),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    }, (res) => {
      if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
        reject(new Error(`hrms ${stage} request failed: HTTP ${res.statusCode ?? 0}`));
        res.destroy();
        clearTimeout(timer);
        return;
      }
      const chunks: Buffer[] = [];
      let bytes = 0;
      res.on('data', (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > MAX_RESPONSE_BYTES) {
          reject(new Error(`hrms ${stage} response exceeds size limit`));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      res.on('error', () => {
        clearTimeout(timer);
        reject(new Error(`hrms ${stage} ${timedOut ? 'request timed out' : 'response interrupted'}`));
      });
      res.on('end', () => {
        clearTimeout(timer);
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown); }
        catch { reject(new Error(`hrms ${stage} response is not valid JSON`)); }
      });
    });
    const timer = setTimeout(() => {
      timedOut = true;
      req.destroy();
      reject(new Error(`hrms ${stage} request timed out`));
    }, timeoutMs);
    req.on('error', () => {
      clearTimeout(timer);
      reject(new Error(`hrms ${stage} ${timedOut ? 'request timed out' : 'request failed'}`));
    });
    req.on('close', () => clearTimeout(timer));
    req.end(payload);
  });
}

/** ITAM-owned connector; request injection enables local wire-protocol tests. */
export function createhrmsFeedFetcher(timeoutMs = 60_000, request: Request = httpsRequest): hrmsFeedFetcher {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
    throw new Error('hrms timeout must be a positive integer within the Node timer range');
  }
  return {
    async fetchEmployeeMasterSnapshot(): Promise<readonly hrmsRawEmployee[]> {
      let base: URL;
      try { base = new URL(process.env.ITAM_hrms_BASE_URL ?? 'https://NorthstarOps.hrms.in'); }
      catch { throw new Error('hrms base URL must be an HTTPS origin'); }
      if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/') {
        throw new Error('hrms base URL must be an HTTPS origin');
      }
      const client_id = required('ITAM_hrms_CLIENT_ID');
      const client_secret = required('ITAM_hrms_CLIENT_SECRET');
      const datasetKey = required('ITAM_hrms_DATASET_KEY');
      const token = await requestJson(request, new URL('/oauth/v2token', base), 'GET',
        { client_id, client_secret, grant_type: 'client_credentials' }, timeoutMs, 'token');
      if (!object(token) || typeof token.access_token !== 'string' ||
        !/^[A-Za-z0-9._~+\/-]+=*$/.test(token.access_token) || token.access_token.length > 8192) {
        throw new Error('hrms token response missing or invalid access_token');
      }
      const response = await requestJson(request, new URL('/masterapi/employee', base), 'POST',
        { datasetKey }, timeoutMs, 'employee', token.access_token);
      if (!object(response) || response.status !== 1 || !Array.isArray(response.employee_data) ||
        response.employee_data.length === 0 || !response.employee_data.every(object)) {
        throw new Error('hrms employee response invalid or empty');
      }
      return response.employee_data;
    },
  };
}

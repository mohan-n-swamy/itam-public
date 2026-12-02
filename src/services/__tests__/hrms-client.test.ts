import { createServer, request as httpRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import { once } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createhrmsFeedFetcher } from '../hrms-client.js';

afterEach(() => vi.unstubAllEnvs());

async function withServer(handler: (req: IncomingMessage, res: ServerResponse) => void,
  run: (fetcher: ReturnType<typeof createhrmsFeedFetcher>) => Promise<void>, timeout = 1000) {
  vi.stubEnv('ITAM_hrms_BASE_URL', 'https://vendor.example');
  vi.stubEnv('ITAM_hrms_CLIENT_ID', 'fixture-client');
  vi.stubEnv('ITAM_hrms_CLIENT_SECRET', 'fixture-secret');
  vi.stubEnv('ITAM_hrms_DATASET_KEY', 'fixture-dataset');
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('test server address missing');
  const fetcher = createhrmsFeedFetcher(timeout, (url, options, callback) =>
    httpRequest(new URL(url.pathname, `http://127.0.0.1:${address.port}`), options, callback));
  try { await run(fetcher); }
  finally { server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); }
}

describe('standalone hrms wire transport', () => {
  it('sends real GET JSON body then authenticated POST', async () => {
    const calls: unknown[] = [];
    await withServer((req, res) => {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        calls.push({ method: req.method, path: req.url, body: JSON.parse(body),
          lengthMatches: req.headers['content-length'] === String(Buffer.byteLength(body)), authorization: req.headers.authorization });
        res.end(JSON.stringify(req.url === '/oauth/v2token' ? { access_token: 'fixture-token' } :
          { status: 1, employee_data: [{ employee_id: 'fixture-1' }] }));
      });
    }, async (fetcher) => {
      await expect(fetcher.fetchEmployeeMasterSnapshot()).resolves.toEqual([{ employee_id: 'fixture-1' }]);
    });
    expect(calls).toEqual([
      { method: 'GET', path: '/oauth/v2token', body: { client_id: 'fixture-client', client_secret: 'fixture-secret', grant_type: 'client_credentials' }, lengthMatches: true, authorization: undefined },
      { method: 'POST', path: '/masterapi/employee', body: { datasetKey: 'fixture-dataset' }, lengthMatches: true, authorization: 'Bearer fixture-token' },
    ]);
  });

  it.each([null, {}, { access_token: 7 }, { access_token: 'secret\r\nheader' }])('refuses invalid token shape %j', async (body) => {
    await withServer((_req, res) => res.end(JSON.stringify(body)), async (fetcher) => {
      await expect(fetcher.fetchEmployeeMasterSnapshot()).rejects.toThrow('missing or invalid access_token');
    });
  });

  it.each([null, {}, { status: 1, employee_data: [] }, { status: 1, employee_data: {} },
    { status: 1, employee_data: [null] }, { status: 0, employee_data: [{}] }])('refuses invalid snapshot %j', async (body) => {
    await withServer((req, res) => res.end(JSON.stringify(req.url === '/oauth/v2token' ? { access_token: 'fixture-token' } : body)), async (fetcher) => {
      await expect(fetcher.fetchEmployeeMasterSnapshot()).rejects.toThrow('employee response invalid or empty');
    });
  });

  it('refuses redirects without forwarding credentials or leaking content', async () => {
    let calls = 0;
    await withServer((_req, res) => {
      calls++;
      res.writeHead(302, { location: 'https://elsewhere.invalid' });
      res.end('fixture-secret');
    }, async (fetcher) => {
      await expect(fetcher.fetchEmployeeMasterSnapshot()).rejects.toThrow('hrms token request failed: HTTP 302');
    });
    expect(calls).toBe(1);
  });

  it('sanitizes invalid JSON errors', async () => {
    await withServer((_req, res) => res.end('fixture-secret'), async (fetcher) => {
      await expect(fetcher.fetchEmployeeMasterSnapshot()).rejects.toThrow(/^hrms token response is not valid JSON$/);
    });
  });

  it('times out even after headers arrive', async () => {
    await withServer((_req, res) => { res.writeHead(200); res.write('{'); }, async (fetcher) => {
      await expect(fetcher.fetchEmployeeMasterSnapshot()).rejects.toThrow('request timed out');
    }, 50);
  });

  it.each(['http://vendor.example', 'https://user:secret@vendor.example', 'https://vendor.example/path', 'not a url'])('rejects unsafe origin: %s', async (url) => {
    vi.stubEnv('ITAM_hrms_BASE_URL', url);
    await expect(createhrmsFeedFetcher().fetchEmployeeMasterSnapshot()).rejects.toThrow('HTTPS origin');
  });

  it('validates dataset before requesting token', async () => {
    let calls = 0;
    await withServer((_req, res) => { calls++; res.end('{}'); }, async (fetcher) => {
      vi.stubEnv('ITAM_hrms_DATASET_KEY', '');
      await expect(fetcher.fetchEmployeeMasterSnapshot()).rejects.toThrow('missing runtime config ITAM_hrms_DATASET_KEY');
    });
    expect(calls).toBe(0);
  });
});

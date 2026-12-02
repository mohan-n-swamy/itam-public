import type { PrivateNotificationTransport, SendResult } from './request-notifications.js';

// No channel fallback, interaction handling, secrets in errors, or implicit retry. Blocks are display only.
export function createRequestSlackTransport(token: string, http: typeof fetch = fetch): PrivateNotificationTransport {
  if (!token.trim()) throw new Error('Slack bot token is required');
  const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  async function call(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; body: Record<string, unknown>; status: number; retry: number }> {
    const lookup = method === 'users.lookupByEmail';
    const response = await http(`https://slack.com/api/${method}${lookup ? `?email=${encodeURIComponent(String(body.email))}` : ''}`, { method: lookup ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=utf-8' },
      ...(lookup ? {} : {body: JSON.stringify(body)}), redirect: 'error', signal: AbortSignal.timeout(15_000) });
    const data = response.status === 429 ? {} : object(await response.json());
    return { ok: response.ok && data.ok === true, body: data, status: response.status,
      retry: Math.min(3600, Math.max(60, Number(response.headers.get('retry-after')) || 60)) };
  }
  return { async send(email, text, key, blocks): Promise<SendResult> {
    let posting = false;
    try {
      const user = await call('users.lookupByEmail', { email });
      if (user.status === 429) return { outcome: 'retry', error: 'slack_rate_limited', retryAfter: user.retry };
      const identity = object(user.body.user), profile=object(identity.profile);
      if (!user.ok || typeof identity.id !== 'string' || identity.deleted || identity.is_bot
        || (profile.email !== undefined && (typeof profile.email !== 'string' || profile.email.toLowerCase()!==email.toLowerCase())))
        return { outcome: 'failed', error: 'slack_identity_unavailable' };
      const dm = await call('conversations.open', { users: identity.id });
      if (dm.status === 429) return { outcome: 'retry', error: 'slack_rate_limited', retryAfter: dm.retry };
      const channel=object(dm.body.channel);
      if (!dm.ok || typeof channel.id !== 'string' || !channel.id.startsWith('D'))
        return { outcome: 'failed', error: 'slack_private_dm_unavailable' };
      posting = true;
      const result = await call('chat.postMessage', { channel: channel.id, text, ...(blocks?.length ? { blocks } : {}), client_msg_id: key, unfurl_links: false, unfurl_media: false });
      if (result.status === 429) return { outcome: 'retry', error: 'slack_rate_limited', retryAfter: result.retry };
      if (result.status >= 500 || typeof result.body.ok !== 'boolean' || ['internal_error','fatal_error','request_timeout'].includes(String(result.body.error))) return { outcome: 'uncertain', error: 'slack_send_outcome_unknown' };
      if (!result.ok) return { outcome: 'failed', error: 'slack_send_rejected' };
      if (typeof result.body.ts !== 'string' || result.body.channel !== channel.id)
        return { outcome: 'uncertain', error: 'slack_send_receipt_invalid' };
      return { outcome: 'sent', channel: result.body.channel, ts: result.body.ts };
    } catch { return { outcome: posting ? 'uncertain' : 'failed', error: posting ? 'slack_send_outcome_unknown' : 'slack_resolution_failed' }; }
  } };
}

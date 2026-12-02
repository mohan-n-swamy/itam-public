// Private request alerts only. Approval remains on the authenticated web surface.
import { renderApprovalCard, type ApprovalCardFields, type SlackBlock } from './notification.js';
export type NotificationItem = { id: string; request_id: string; request_ref: string; recipient_person_id: string; purpose: number; attempt: number; email: string;
  /** Purpose 40: the request_state alias of the source event. */
  status_alias?: string;
  /** Purpose 10 (C69): fields only when every card fact is recorded; otherwise each gap is named. */
  card?: { fields: ApprovalCardFields | null; missing: readonly string[] } };
export type SendResult = { outcome: 'sent'; channel: string; ts: string } | { outcome: 'failed' | 'uncertain' | 'retry'; error: string; retryAfter?: number };
export interface RequestNotificationStore {
  claim(): Promise<NotificationItem | null>;
  finish(item: NotificationItem, result: SendResult): Promise<void>;
}
export interface PrivateNotificationTransport { send(email: string, text: string, key: string, blocks?: readonly SlackBlock[]): Promise<SendResult> }

function requestLink(item: NotificationItem, baseUrl: string): string {
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Notification URL must be an HTTPS origin');
  url.searchParams.set('request_id', item.request_id);
  return url.href;
}

export function notificationText(item: NotificationItem, baseUrl: string): string {
  const gaps = item.purpose === 10 && item.card?.missing.length ? ` Not yet recorded: ${item.card.missing.join('; ')}.` : '';
  const context = item.purpose === 10 ? `A request needs your decision. Technical assessment and any purchase cost may still be pending.${gaps}`
    : item.purpose === 30 ? 'An approved request needs IT assessment. Approval alone does not confirm technical eligibility or authorise purchase.'
      : item.purpose === 40 ? `Your request is now: ${item.status_alias ?? 'updated'}.`
        : item.purpose === 50 ? 'A software request needs your Finance decision. Open it to see the request and any budget evaluation.'
          : 'A decision was recorded on your request. Open it to see the decision and notes.';
  return `${item.request_ref}: ${context}\n${requestLink(item, baseUrl)}`;
}

/** C69: the full-context card, only when C20's renderer accepts every figure. The buttons carry the
 * notification id and no authority; nothing handles them until Mohan unlocks a decision interaction. */
export function notificationBlocks(item: NotificationItem, baseUrl: string): readonly SlackBlock[] | undefined {
  if (item.purpose !== 10 || !item.card?.fields) return undefined;
  const button = (action_id: string, text: string, style: string): SlackBlock => ({ type: 'button', action_id, style, value: item.id, text: { type: 'plain_text', text } });
  return [...renderApprovalCard(item.card.fields).blocks,
    { type: 'section', text: { type: 'mrkdwn', text: `${item.request_ref}: <${requestLink(item, baseUrl)}|Open the request>` } },
    { type: 'actions', block_id: 'request_decision', elements: [button('request_approve', 'Approve', 'primary'), button('request_reject', 'Reject', 'danger')] }];
}

export async function runRequestNotificationBatch(store: RequestNotificationStore, transport: PrivateNotificationTransport, baseUrl: string, limit = 20): Promise<{ processed: number }> {
  // Validate configuration before claiming durable work.
  notificationText({ id: '', request_id: '', request_ref: '', recipient_person_id: '', purpose: 10, attempt: 0, email: '' }, baseUrl);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Invalid notification batch limit');
  let processed = 0;
  while (processed < limit) {
    const item = await store.claim();
    if (!item) break;
    let result: SendResult;
    try { result = await transport.send(item.email, notificationText(item, baseUrl), item.id, notificationBlocks(item, baseUrl)); }
    catch { result = { outcome: 'uncertain', error: 'transport_outcome_unknown' }; }
    await store.finish(item, result);
    processed++;
  }
  return { processed };
}

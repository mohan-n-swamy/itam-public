import { createDbHandle } from '../db/pool.js';
import { createRequestNotificationStore, enqueueRequestNotifications } from '../db/adapters/request-notification-adapter.js';
import { runRequestNotificationBatch } from '../services/request-notifications.js';
import { createRequestSlackTransport } from '../services/request-slack-transport.js';

async function main(): Promise<void> {
  if (process.env.ITAM_REQUEST_NOTIFICATIONS_ENABLED !== 'true') { console.log('Request notifications disabled'); return; }
  const since = process.env.ITAM_NOTIFICATION_EVENTS_SINCE;
  const itPersonId = process.env.ITAM_NOTIFICATION_IT_PERSON_ID;
  const base = process.env.ITAM_PUBLIC_URL;
  const token = process.env.ITAM_SLACK_BOT_TOKEN;
  if (!since || !itPersonId || !base || !token) throw new Error('Notification configuration incomplete');
  const db = createDbHandle(process.env.DATABASE_URL);
  try {
    const enqueued = await enqueueRequestNotifications(db,{since,itPersonId});
    const result = await runRequestNotificationBatch(createRequestNotificationStore(db),createRequestSlackTransport(token),base);
    console.log(JSON.stringify({enqueued,...result}));
  } finally { await db.end(); }
}
main().catch(() => { console.error('Request notification worker failed; inspect durable delivery history and configuration.'); process.exitCode=1; });

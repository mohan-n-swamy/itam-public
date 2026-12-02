import { createDbHandle } from '../db/pool.js';
import { seedApprovedAccessPolicy } from '../services/access-policy-seed.js';

async function main() {
  const args = process.argv.slice(2);
  const check = args[0] === '--check';
  const flags = check ? args.slice(1) : args;
  if (flags.length !== 2 || flags[0] !== '--actor-email' || !flags[1]) throw new Error('Usage: auth-role-seed [--check] --actor-email <approved actor email>');
  // The web app cannot grant roles. Apply requires an explicitly provisioned policy
  // writer connection; check can use the ordinary SELECT-only application role.
  const url = check ? process.env.DATABASE_URL : process.env.ITAM_POLICY_DATABASE_URL;
  if (!url) throw new Error('Policy database configuration missing');
  const db = createDbHandle(url);
  try { console.log(JSON.stringify(await seedApprovedAccessPolicy(db, flags[1], check))); }
  finally { await db.end(); }
}
main().catch(() => { console.error('Access policy seed refused; check explicit actor, owner identities, feed freshness and policy database access.'); process.exitCode = 1; });

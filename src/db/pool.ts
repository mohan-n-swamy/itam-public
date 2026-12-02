// The one place a real Postgres connection is made. Every service takes a narrow
// injected interface; the adapters in src/db/adapters/ implement those interfaces
// over THIS pool. Config is runtime-served (G-12a): DATABASE_URL, never inlined —
// the name follows node-pg-migrate's own default (.env.example documents it).
//
// search_path is pinned to itam per connection, the same way ops/apply-migration.sh
// applies waves (PGOPTIONS search_path=itam): partitions and queries stay unqualified
// and resolve onto the product's schema, never public.
import pg from 'pg';

export type Queryable = Readonly<{
  query(text: string, values?: readonly unknown[]): Promise<{ rows: any[]; rowCount: number | null }>;
}>;

export type DbHandle = Readonly<{
  query: Queryable['query'];
  // One BEGIN/COMMIT per call; ROLLBACK on any throw. Services compose their writes
  // inside exactly one transaction (the house pattern's tx callback).
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  end(): Promise<void>;
}>;

export function createDbHandle(databaseUrl: string | undefined): DbHandle {
  if (!databaseUrl) {
    throw new Error(
      'NEEDS_LIVE_WIRE: DATABASE_URL is unset. Config is runtime-served (G-12a); ' +
        'see .env.example. No default connection string exists, deliberately.',
    );
  }
  const pool = new pg.Pool({ connectionString: databaseUrl, options: '-c search_path=itam' });
  return {
    query: (text, values) => pool.query(text, values as unknown[]),
    transaction: async <T,>(fn: (tx: Queryable) => Promise<T>): Promise<T> => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn({ query: (t, v) => client.query(t, v as unknown[]) });
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    end: () => pool.end(),
  };
}

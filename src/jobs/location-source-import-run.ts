// C70 job: load one exported file of a watched location source. Nothing is fetched; --live always refuses.
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { createDbHandle } from '../db/pool.js';
import { createLocationSourceImport, LocationSourceRefused, readExportFile, refuseLiveRead } from '../services/location-source-import.js';

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { source: { type: 'string' }, file: { type: 'string' }, actor: { type: 'string' }, live: { type: 'boolean' } } });
  if (values.live) refuseLiveRead(process.env);
  if (!values.source || !values.file || !values.actor) throw new LocationSourceRefused('Use location-source-import-run --source occ_master_sheet|facilities_register --file <path> --actor <person_id>', 400);
  const bytes = await readExportFile(values.file); // bounded: an oversized file is refused by the loader, which marks the source red
  const db = createDbHandle(process.env.DATABASE_URL);
  try {
    console.log(JSON.stringify(await createLocationSourceImport(db).importFile({ source: values.source, file_name: basename(values.file), bytes }, values.actor)));
  } finally { await db.end(); }
}
main().catch((error: unknown) => {
  // Refusal text names rows and columns only. pg puts row values in error.detail, which stays out of the log.
  console.error(error instanceof LocationSourceRefused ? error.message : 'Location source import failed or rolled back; nothing was staged.');
  process.exitCode = 1;
});

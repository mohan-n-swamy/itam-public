import { createDbHandle } from './db/pool.js';
import { createApp } from './http/app.js';
import { needsLiveWireAuthGuard } from './http/server.js';
import { registerStaticSite } from './http/static-site.js';
import { createGoogleAuth, googleAuthConfig } from './http/google-auth.js';

const db = createDbHandle(process.env.DATABASE_URL);
const authConfig = googleAuthConfig();
const app = createApp(db, authConfig ? createGoogleAuth(db, authConfig) : needsLiveWireAuthGuard());

// The built front end, if it has been built. Reported either way rather than assumed:
// an API serving 404 for every page looks identical to a missing deploy step.
const site = registerStaticSite(app);

const port = Number(process.env.PORT ?? 3000);

// Bind loopback by default -- a process started on a host should not be reachable from
// the network without someone saying so. Inside a container that default is wrong in a
// way that looks like a broken build: the process comes up, the port mapping exists, and
// every request is refused, because 127.0.0.1 in a container namespace is not the host's.
// So the address is configuration, and the compose file sets HOST=0.0.0.0 while still
// publishing to 127.0.0.1 on the VPS, which is where the exposure decision actually is.
const host = process.env.HOST ?? '127.0.0.1';

await app.listen({ port, host });
console.log(`itam-public listening on ${host}:${port}, commit ${process.env.GIT_SHA ?? '(unset)'}`);
console.log(site ? 'front end: served from web/dist' : 'front end: NOT built — run npm run build:web');

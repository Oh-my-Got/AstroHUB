# On-demand Windows deployment

AstroHUB runs on a Windows host using PostgreSQL, the Node API, Astro's standalone Node server, Caddy and ngrok. The HTTPS demo is available while the host is awake, online and running the services and tunnel. YouTube and Twitch embedded playback were confirmed on the public deployment. Public account access uses password registration and login. Google sign-in requires a configured OAuth client and an exact public callback. Twitch Helix credentials enable status and previews. Twitch playback uses the channel name and the public hostname as the player parent. Individual feeds still depend on provider availability and embedding permissions.

## Install and configure once

1. Install Node 22.23.5 (with npm), PostgreSQL 18 tools, Caddy 2.11.9 and the ngrok CLI. Review [production startup](PRODUCTION_STARTUP.md) for the application environment and proxy contract. For ordinary local development, use [development setup](DEVELOPMENT.md).
2. Create the private, Git-ignored `.deployment-local` directory and restrict it to your Windows account and local administrators/SYSTEM. Copy `deployment/machine.example.json` to `.deployment-local/demo-machine.json`. Set the executable, clean source export, dedicated storage, run directory and environment file paths. Relative paths resolve from the machine file. Export the release commit with `git archive` and extract it to the configured source directory. Use a fresh export for a new revision. Keep both package directories free of `.env` files.
3. For an existing prepared demo, use its existing configuration and proceed to startup. For a fresh demo, initialize a separate PostgreSQL 18 cluster using `initdb` with SCRAM authentication. Bind it to loopback on the configured port (55450 in the example). Use `createuser --login --pwprompt` and `createdb --owner` to create a dedicated unprivileged application login and its database. Put the exact database name from the machine configuration in `.astrohub-demo` inside that cluster. Keep the retained database separate from development and verification data.
4. In the private backend environment file, set `DATABASE_URL=postgresql://<role>:<encoded-password>@127.0.0.1:55450/astrohub_demo`, substituting the configured port and database. Optional backend settings are listed in [development configuration](DEVELOPMENT.md#2-configuration). Keep secrets out of the machine JSON, export, Caddyfile and ngrok template.
5. For initial preparation only, start the dedicated cluster with `pg_ctl`. From the exported backend directory, run the commands below with the pinned Node/npm on PATH. The seed and migration commands write to the configured database. Verify the catalogue and stop the dedicated cluster with `pg_ctl -D <data-directory> -m fast -w stop` before using the launcher.

```powershell
npm ci
npm run db:generate
node --env-file="<absolute-private-backend-env>" node_modules/prisma/build/index.js migrate deploy
node --env-file="<absolute-private-backend-env>" src/seed.ts
node --env-file="<absolute-private-backend-env>" src/catalogue-command.ts
```

## Build, start and stop

Run from the repository root under the same Windows account. The launcher starts only local services and does not initialize, migrate or seed the database.

```powershell
# First launch for this release export and public origin
./scripts/deployment/Start.ps1 -Build

# Subsequent launches with the same build
./scripts/deployment/Start.ps1
```

Both launch and shutdown accept `-MachineConfig <path>` for another private configuration. The build starts the backend before prerendering the frontend. Startup checks the marked cluster, exclusive run state, required ports and service readiness. It logs to the configured private run directory. Rebuild when changing the public origin or application export.

After local readiness, run the tunnel in a separate terminal:

```powershell
ngrok config check --config deployment/ngrok.yml
ngrok start observatory-demo --config deployment/ngrok.yml
```

Supply `NGROK_AUTHTOKEN` privately to the ngrok process or merge a private ngrok configuration using a comma-separated `--config` list, with the tracked template last. The template and `deployment/deployment.json` must agree on the assigned hostname and proxy port. Caddy accepts that host on loopback. Only the HTTPS frontend is exposed through ngrok. The backend, PostgreSQL and management interfaces stay local.

Stop ngrok with Ctrl+C in its terminal, then run `./scripts/deployment/Stop.ps1`. The launcher drains services and stops the marked database using recorded process ownership. If shutdown reports an incomplete run, inspect its private state and logs before retrying. Database files persist between sessions. For transfer to another host, stop public access and freeze writes, then use an encrypted logical backup and verify a restore to a separate database before switching hosts.

## Availability and verification

The free ngrok endpoint can show a browser interstitial and is subject to account usage limits, service interruptions and the assigned hostname. ngrok terminates public TLS. The tracked configuration disables the local inspector and remote agent management. Keep credential and request logs private.

The [release verification guide](RELEASE_VERIFICATION.md) covers isolated application qualification. The existing `scripts/deployment/verify.ps1` harness uses a disposable loopback database and exercises the local proxy and lifecycle without a public tunnel. Actual YouTube and Twitch playback were checked separately through the public HTTPS endpoint. Use the private backend environment file for provider credentials, then restart the deployment to load them.

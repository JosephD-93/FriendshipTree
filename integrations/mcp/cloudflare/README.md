# Cloudflare deployment (initial low-cost option)

The app's AI inbox API and MCP tool contract are unchanged from the portable Node server. Workers is the first host; D1 is the pending-only database. No Durable Objects or AI inference are needed. Stay on the Free plan initially; request, CPU, storage and authentication-provider limits apply. Do not switch to a paid plan without explicit approval.

## Provision once (account owner)

1. Sign in to Cloudflare, enable Workers and choose a workers.dev subdomain. Create a D1 database named friendshiptree-inbox (prefer EU jurisdiction if available).
2. On a trusted computer with Node 24, clone this repository. From integrations/mcp run npm install, then npm test and npm run cloudflare:check. Authenticate Wrangler with npx wrangler login. Never put account tokens in this repository or chat.
3. Copy cloudflare/wrangler.example.toml to cloudflare/wrangler.toml (local only). Replace the dummy database UUID with the actual D1 ID; replace the public base URL with your exact assigned HTTPS Worker origin; set the exact app origin after verifying the device WebView origin. Create the OAuth application with an established identity provider supporting PKCE and the chosen MCP client's registration/redirect requirements. Follow the current host's OAuth instructions. Configure issuer and JWKS URL, audience equal to the HTTPS /mcp resource, imports:submit scope, short-lived RS256/ES256 JWTs and consent only for your account. Verify the provider actually issues these claims. Do not deploy with placeholder configuration.
4. Set OAUTH_OWNER_SUB and INBOX_KEY_SHA256 via Wrangler secrets (npx wrangler secret put NAME --config cloudflare/wrangler.toml) or the Cloudflare dashboard. Use a fresh random 32-byte inbox key as described in the parent README; store only its SHA-256 hash in the Worker. Keep the original in your password manager. No secret is required in the Android build. Set exact CORS origins, not * or null.
5. Apply D1 migration: npx wrangler d1 migrations apply INBOX --remote --config cloudflare/wrangler.toml. Deploy: npm run cloudflare:deploy. No automatic production deployment is configured. Test using synthetic data and check the authorization gates before sending personal information. For now connect via the custom plugin UI where account/region allows. Gemini's consumer custom MCP availability must be verified independently.
6. In FriendshipTree open Calendar → Add → Travel & data import → AI import inbox, enter Worker origin and private inbox key, refresh, review and confirm. Use the /mcp URL for assistant connections. The key stays only in app memory; manual file import still works offline.

## Portability and migration later

- The tool schema, importer validation, receipt shape and phone inbox API are shared; keep these stable. The database layer is an adapter with enqueue/list/get/archive/purge operations (the portable Node adapter is retained). Use the same canonical payload/digest and preserve existing IDs and expiry times on migration.
- D1 only holds pending proposals and short-lived digest receipts. Confirmed records remain on devices and existing planner sync. No app records are moved to a new host. Archive clears the active payload, but Cloudflare recovery snapshots may retain previous versions until provider retention expires; verify provider policies before sensitive data. Payloads are not application-layer encrypted.
- If needed, migrate to Node plus SQLite/PostgreSQL on a managed host or private VPS. Freeze submissions, transfer only unexpired pending payloads and receipts using a protected administrator export/import procedure, check counts/digests, then switch the server origin and reauthorise assistants. A custom domain can later keep the URL stable. An automated database migration/export tool has not been implemented; do not expose an export API to AI clients.
- Future upgrades: native encrypted credential storage, per-assistant scopes and audit attribution, optional client-side encrypted inbox, rate limits, monitored delivery, and read-only permissions only after a separate privacy review.

Official docs:
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/reference/migrations/
- https://developers.openai.com/plugins/build/auth

This PR provides deployment code, not a deployed service. The account, database binding, OAuth provider, and real assistant/client handshake are not yet configured.


## Existing friendshiptree-ai Worker: GitHub/Cloudflare Builds recovery

The Android/Vite project at the repository root is NOT the Worker. Do not allow Wrangler to auto-configure that project, upgrade Vite for the Worker, or deploy dist as the AI bridge. The Worker entry point is integrations/mcp/cloudflare/worker.mjs.

In the existing Cloudflare Worker, check Settings > Build (the Git connection settings live in Cloudflare, not GitHub):
- Root directory: integrations/mcp
- Production branch: main
- Build command: npm install --no-audit --no-fund && npm test && npm run cloudflare:check
- Deploy command: npm run cloudflare:deploy:ci
- Build variables: NODE_VERSION=24, SKIP_DEPENDENCY_INSTALL=1, FT_D1_DATABASE_ID=<UUID of the existing friendshiptree-inbox database, NOT a new database>.
- Verify the existing Worker runtime settings and bindings match the checked-in example (including the existing INBOX binding and scheduled cleanup). Retain the existing runtime OAuth configuration and secrets. The CI command uses --keep-vars and does not upload any secrets, replace database contents or run migrations. The generated config has no example runtime values and is gitignored.
- Production deploy fails closed outside main or if the D1 ID is missing/invalid. Do not put runtime keys into build variables or GitHub files.
- If preview builds are enabled, do not deploy production or upload a version sharing the production D1 database from a feature branch. Use a separately isolated preview configuration, or disable preview builds if desired. The production branch control is not changed by this repository update.
- Optional build watch paths: integrations/mcp/** to avoid deploying the Worker for unrelated Android UI changes.
- After the next successful production deployment, verify /health returns HTTP 200, unauthorized inbox access returns 401, the app's authenticated flight-provider check returns the actual configuration status, and review the Cloudflare deployment commit. A health response alone does not verify code version or provider access.

This procedure assumes the existing Worker uses the runtime configuration and D1 binding documented above. If the actual dashboard settings differ (custom routes, bindings, triggers, etc.), reconcile them with the template before using this deploy command. Do not replace the live configuration blindly.

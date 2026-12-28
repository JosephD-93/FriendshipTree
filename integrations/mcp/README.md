# FriendshipTree private AI bridge (development preview)

**Preferred initial host:** [Cloudflare Workers + D1 deployment guide](cloudflare/README.md). The standalone Node server described below is the portable fallback.

One single-owner MCP service accepts proposed travel bookings and tasks. It cannot read the phone's calendar, photos, GPS, health records, contacts or saved tasks. The phone's separate inbox API lists, retrieves and archives pending messages. Every message still goes through the normal local preview, duplicate check and confirmation. No assistant can approve it on the user's behalf.

## Deployment prerequisites

This is source code, not a hosted integration. Run Node 24+ with a persistent private volume, HTTPS reverse proxy, and an OAuth 2.1 provider supporting authorization code + PKCE, discovery, resource/audience binding, and either client registration or static OAuth client credentials for each assistant. This implementation uses the established MCP SDK v1 Streamable HTTP protocol; validate each host's actual negotiated protocol before connecting real records. Deploy one instance per owner, not as a multi-tenant service. Do not use GitHub Pages as a server or commit credentials.

From the repository root: `npm --prefix integrations/mcp install`, then `npm --prefix integrations/mcp test`. Set the following environment variables in the hosting platform's secret/configuration manager:

| Variable | Meaning |
| --- | --- |
| PUBLIC_BASE_URL | HTTPS origin of this bridge, no path |
| OAUTH_ISSUER | Exact HTTPS issuer claim from your OAuth provider |
| OAUTH_JWKS_URL | Trusted provider's HTTPS JSON web key set URL |
| OAUTH_OWNER_SUB | Your one authorised subject ID from that provider |
| INBOX_KEY_SHA256 | SHA-256 hex digest of an independently generated high-entropy phone inbox key |
| APP_ORIGINS | Comma-separated exact trusted WebView/web app origins (verify actual Capacitor origin; no wildcard) |
| INBOX_DB_PATH | Database filename in persistent private volume |
| PORT | Internal HTTP port, default 8080 |

Generate the inbox key locally with a cryptographic random generator, e.g. `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Keep it private. Hash locally, store only the hash on the server, and enter the original key into the phone app. Do not paste it into AI conversations or URLs. The key is not the OAuth client secret or bearer token. Rotate the key to revoke phone inbox access. Revoke OAuth access at the provider separately. Set the provider audience exactly to PUBLIC_BASE_URL + /mcp and scope imports:submit. Restrict authorization to your own account and consented clients; require short-lived signed access tokens (RS256 or ES256). Configure redirect URLs per each assistant's current official instructions. Start via `npm --prefix integrations/mcp start`. Restrict inbound traffic to HTTPS proxy, enable rate limiting, disable body/header logging, configure private encrypted volume and backups (or disable volume backups), and verify credentials are not logged. Pending payloads are stored in SQLite, not application-layer encrypted. They expire after seven days; archive removes payload and keeps a digest receipt until expiry. Capacity counts receipts as well as pending records.

## Test before connecting

Use synthetic data only. Verify discovery metadata at /.well-known/oauth-protected-resource/mcp, public tool discovery, 401 on unauthorised tools/call, rejection of tokens with wrong issuer/audience/subject/scope or expiry, successful submit with valid token, and 401 for a wrong inbox key. Test the actual MCP client handshake, rate limit, CORS, app review, duplicate submission and archive; the unit tests do not test a deployed OAuth provider or assistant connection.

In ChatGPT's custom MCP/plugin configuration, use the deployed HTTPS /mcp URL and OAuth configuration. Connect Gemini via its custom connected apps UI only where eligible. Google currently limits this consumer feature to eligible US personal accounts; verify current availability. Do not use a no-auth public endpoint as a workaround.

In FriendshipTree: Calendar → Add → AI import inbox. Enter HTTPS origin and the separate inbox key; Refresh inbox, Review import, confirm travel/tasks normally, then archive the pending message. No automatic background fetch or import. The Android app can optionally remember the connection using Keystore; browser storage remains memory-only. Automatic archive requires matching saved records and explicit approval. Confirmed records use existing planner sync.

## Current scope

Flight, timezone, hotel, train, activity, planned task, shopping, recipe, consumed nutrition, saved workout routine and habit-definition records. Habits target an existing uniquely named list and add no completions. Workouts are routines, not logged exercise sets. Recipes require weighed ingredients; no unknown nutrient amounts are invented. Nutrition amounts apply to the consumed portion and must include provenance and an estimated flag. No medical records, photo, private journal or personal relationship import. Pending payloads are held by the bridge until archived or expiry; do not include sensitive details unnecessarily. Do not submit passport data, payment details, private booking codes or authentication secrets. The server schema validates known types but cannot detect every sensitive value inside free-text notes. Only send information explicitly needed for the import. Hosting, provider configuration, security review, end-to-end tests and personal assistant linking are still required.

## Optional recent flight lookup

The Android flight detail can request one recent FlightAware AeroAPI result page through the existing authenticated inbox bridge. It is disabled unless a server-side Cloudflare secret named FLIGHTAWARE_API_KEY is set. Review the provider's current Personal tier pricing, usage limits and terms before creating or configuring an account; the free monthly credit is not a hard spending cap. There is no polling, subscription or historical premium endpoint. No booking or personal identifiers are sent other than the flight number, route and schedule. Actual gate times are proposed only for an unambiguous matching flight; unknown times stay unknown. Existing confirmed conflicting times are never overwritten automatically. The user must approve any correction. No credential or paid account is created by this feature.

Flight details → Flight API settings includes official registration/pricing links and an authenticated, no-provider-call configuration check at GET /inbox/flight-provider. It returns only provider name and whether the server secret is configured, not whether the credential is valid. Deploy the updated Worker first; an eligible, explicitly approved flight lookup is needed to verify live provider access. The app never stores the provider key.

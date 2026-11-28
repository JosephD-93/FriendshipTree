# FriendshipTree 5 — account synchronisation
Status: stage 1 pure logic, not enabled in production.

## Target
One Google identity, offline local working copies on each device, one logical shared record state, one content-addressed photo library (hash the decoded original bytes, not the base64 text), and two daily verified recovery points referencing immutable photo blobs. A recovery point is not an independent off-account backup. No deletion of existing backups during migration.

## Safety and implementation gates
1. Inventory actual storage schemas and record identifiers, distinguish account records from device settings, auth tokens, diagnostics and cached data. Never sync credentials or PINs. The current automatic backup allowlist is only a starting point: it strips inline image data and is not a full sync schema.
2. Implement a read-only migration preview for old FriendshipTreeBackupPackage v5 and newer FriendshipTreeDriveSnapshot v1. Validate manifest, photo files, IDs and counts; verify account identity via Drive about. The drive.file scope may not expose externally uploaded packages; use explicit user selection/authorization rather than silently requesting broad Drive access.
3. Build a durable local journal with explicit tombstones and stable record IDs. Resolve simultaneous edits conservatively: no timestamp-based last-writer-wins, no deletion from absent records. Conflicts retain both versions and block publish. Map related records and validate references before commit. Persist the last common ancestor and recovery intent, do not overwrite live local data on failure.
4. Choose and verify cloud commit protocol before enabling writes. Drive file list/name lookups alone do not guarantee uniqueness or safe compare-and-swap. Use a transactional revision service or a proven immutable journal protocol; test two devices writing concurrently, retries, account switching, crashes, and offline edits. Do not reuse current snapshot upload worker as a live sync writer without redesign.
5. Upload missing immutable photos only, verify hashes and reference them in records and recovery manifests. Deduplication does not mean deleting device caches. Never garbage-collect until references from live records, both backups, pending writes and conflicts are accounted for with safe concurrency.
6. Seed from a verified device (phone proposed, not assumed authoritative), compare tablet in preview, approve conflicts and verify counts/photos. Pause legacy automatic Drive uploads as part of explicit cutover; preserve all historic backups. Keep device backup until migration is confirmed. Rollback must be tested.
7. After successful migration, rotate at most two logical recovery generations, once daily by default. Write/verify candidate, atomically publish new recovery index, then consider old generation cleanup; temporary third staged generation may exist. Do not delete old Drive packages without separate approval. Test recovery including photos.

## Stage 1
syncFoundation.js implements pure conservative three-way record comparison and a two-generation recovery retention planner. Neither touches localStorage, IndexedDB, network, or files. Unresolved conflicts block publication; caller must retain original inputs. Tests are added to prebuild. No UI, release version, or existing backup behaviour changes.

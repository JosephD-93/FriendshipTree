# Synchronisation coverage audit

Static review of the storage and exchange routes after PR 440. This is not a real-device reconciliation receipt.

| Data | Existing route | Verification / remaining gap |
| --- | --- | --- |
| People and shared social intentions/preferences | Stack/details journal | Text fields allowlisted; exercise simultaneous edits on both devices. |
| Planner, tasks, habits, reflections and context links | Stable-ID record groups | Exact-text receipts for reflection/context arrays; conflict review and device acknowledgement required. |
| Journey edits and photo metadata | Adventure and photo exchange | Existing revision mechanism; verify photo metadata-only changes and missing original repair on Android. |
| Food logs, recipe snapshots, label profiles, trackers, pins | Nutrition groups | Regression coverage for new fields; widget import and mirror require device checks. |
| Body, mood, measured sleep, vitals, heart charts | Wellbeing/health groups | Exercise histogram round trip covered; provider data missing on one device does not erase known cache. Collection size limit remains; no silent pruning. |
| Custom palettes and shared appearance | Preferences group | Recovery adds existing shared preference fields. Device geometry and heart-zone calibration deliberately remain local. |
| Physical assessments and blood records | Separate encrypted health exchange | Encrypted payload round trip; independent edits stop rather than overwrite. No automatic decryption/merge. New ordinary backups exclude this vault; separately sync encrypted health before migration. |
| Lifestyle connections | Derived when health vault unlocked | No separate stored result to sync; calculated from locally available histories. |
| USDA API key | Device-local credential | Excluded from new ordinary backups and legacy general restore. |

Existing independent sync and recovery history is retained. Older backups are not altered. Legacy general import is not an encrypted vault recovery route. Full automatic sync remains distinct from a backup or a two-device test. Follow-up: real-device two-way edits/deletions, interrupted network, simultaneous edits, no-op sync, encrypted conflict review, restore to a test installation. |

## Follow-up: exercise records, routines and live controls

Static coverage review for the current workout release. This is a source audit, not a claim that two physical installations have converged.

| Category | Route / result | Remaining verification |
| --- | --- | --- |
| People, relationships, positions | People Stack and detail exchange, separate map history | Two-way additions, edited relationship fields, deletion conflict; verify no lost links |
| Calendar, tasks, recurring and templates | Planner stable-ID exchange; new workout shortcut uses ordinary calendar state | Actual phone/tablet event creation, edits, deletion and simultaneous changes |
| Exercise and gym routines | Health exerciseJournal and gymRoutines collections with stable IDs, explicit validation, exact stamps, ordinary backup and selective restore | Start notification on phone, record/undo before import, reopen, verify queue receipt, sync both ways; compare named routines on tablet |
| Google swimming / sleep / HR | Account-aware Google history fields; compatible swimming intervals now union rather than overwrite; incompatible observations stop with conflict | Fetch same day with different coverage on two devices, check no duplicate lengths and no loss; conflicting source corrections require review |
| Food / drink | Nutrition record exchange, quick-log import and recipe library | New recipes, quantities, pins, meal edits, deletion and widget import |
| Mood / body / native health | Wellbeing and provider-specific health history | Device reads and source identity |
| Habits, reflections, journals | Habit and journal groups with record deltas | Daily rollover, task completion, independent edits, media metadata |
| Location / photo | Separate location and photo exchange with Wi-Fi deferral and explicit receipts | Interrupted transfer, metadata-only update, previously unreadable images |
| Private data | Separate encrypted calendar and encrypted health routes; private health is not part of ordinary backup | Key recovery and conflict review, never decrypt or transfer to ordinary records |
| Appearance | Shared palette / preferences; screen geometry deliberately local | Theme change on both devices; check local density is preserved |
| Local runtime | Active notification/widget config, rest clock and pending native queue stay on originating device; only committed set records and reusable routine presets exchange | Finish and relaunch, permission denied, offline queue, no-op sync; native queue is not an ordinary backup until imported |

Independent edits/deletions, compatible swim observation union, conflicting intervals and source identity have regression coverage. Exercise record civil date no longer depends on the receiving device's timezone. A backup is not proof of sync; real-device testing remains necessary. Retain original records before any migration; no automatic vault reconciliation or destructive repair.

### Additional findings
- New collections require initial manual Health sync on each installation: the existing automatic group policy deliberately waits for collection linking and consent. Do not describe this as an automatic migration.
- Food/drink and mood native import now share an awaited persistence operation; sync cannot skip a concurrently running importer and report success. Invalid queued rows remain unacknowledged, and corrupt prior quick logs are not overwritten. Local collection validation now precedes reconciliation.
- Non-food quick-log kinds such as urine, thirst, energy, fatigue, soreness, stress, bowel and free-text entries are not covered by the nutrition projection. Do not silently expand the ordinary exchange to these potentially sensitive records. Protected symptoms and medication remain in the encrypted health vault; separate encrypted sync is necessary. This is an outstanding coverage decision, not a successful all-data sync claim.
- Active native workout queue is intentionally not a cross-device live session. Synchronize saved entries after import, not two simultaneous control surfaces across different devices.

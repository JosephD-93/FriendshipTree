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

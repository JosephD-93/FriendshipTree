# Appearance and performance audit — static first pass

Scope: app shell shared design tokens, calendar quick-add and workout/health dialogs, Stack health entry points, exercise history computation, sync and recovery. No Android frame-time/memory profiling or screenshot comparison was performed.

| Area | Finding and change | Device follow-up |
| --- | --- | --- |
| Shared theme | Existing appearance owner writes semantic CSS tokens to body; workout/overview portals now explicitly carry the same palette, density, text and radius tokens | Compare dark/light, custom palette and pill/flat settings; check readable health status colours |
| Daily / weekly / monthly calendar | Quick-add geometry responds to navigation orientation; new shortcut in both menu modes. Workout matching now memoized by relevant inputs | Phone/tablet portrait/landscape, swipes, drag and plus menu clipping |
| Exercise dialogs | Fixed font sizes and spacing overridden by design tokens, bounded viewport, flexible headers and readable numeric cells; preserve individual fixed-width length columns | Large text, long exercise names, selected measurement, 25m/50m swims |
| Exercise overview | Index archived records once by date instead of scanning all records per day; memoize summary, render detailed sessions only when expanded; update on latest health/calendar inputs | Compare 7/30-day totals with known sessions; long archives and repeated opening |
| Notification / widget | Native system notification styling; compact layout fits typical expanded card, rest clock uses Android Chronometer without JavaScript polling | Android notification height/device font scaling; widget resize, tap reliability, permission denied. No guaranteed system layout or timing alert |
| Food, sleep, map, Stack, body and blood | Existing shared token use varies by component; no broad restyling or deletion of existing views in this change | Screen-by-screen audit including graph labels, icons, theme consistency, photo layout, accessibility and scrolling |
| Performance | Targeted static reductions only, no claims of measured FPS, startup time or battery improvement | Profile cold start, map and Stack panning, daily/weekly calendar scrolling, long journals, photo memory and sync network/CPU on Pixel and Galaxy Tab |
| Motion | Exercise dialogs honour reduced-motion system setting | Verify animations remain useful on other screens and large font is usable |

Cross-device exchange changes are documented in the sync audit. Both builds and on-device checks must pass before claiming release quality. The ordinary backup does not include unimported native workout queue or encrypted health vault. Native notification rest clock is elapsed time versus target, not an exact alarm.

Additional static changes: the calendar clock refreshes at the next minute boundary and stops polling while hidden; weekly event sorting and attendee lookups reuse memoized date/people indices instead of repeating scans on clock ticks. No device performance measurements have been made.
